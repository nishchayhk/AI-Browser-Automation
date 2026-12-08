import type { Request, Response } from "express";
import mongoose from "mongoose";

import { targetSites } from "../../automation/browser/target-sites.js";
import { TargetWebsiteSelection } from "../../models/TargetWebsiteSelection.js";
import { CustomTargetWebsite } from "../../models/CustomTargetWebsite.js";
import { validateTargetUrl } from "../../automation/security/url-security.js";

// Temporary user ID until multi-user authentication is implemented.
const TEMP_USER_ID = "demo-user-001";

/**
 * Derives a human-readable website name from a URL if no name was provided.
 * e.g., "https://www.justdial.com/Free-Listing" -> "Justdial - Free Listing"
 */
function deriveWebsiteName(url: string): string {
  try {
    const parsed = new URL(url);
    const hostParts = parsed.hostname.replace(/^www\./, "").split(".");
    const domainName =
      hostParts.length > 0
        ? hostParts[0].charAt(0).toUpperCase() + hostParts[0].slice(1)
        : parsed.hostname;

    const pathSegments = parsed.pathname
      .split("/")
      .filter(Boolean)
      .map(
        (segment) =>
          segment.charAt(0).toUpperCase() +
          segment.slice(1).replace(/[-_]/g, " ")
      );

    if (pathSegments.length > 0) {
      return `${domainName} - ${pathSegments[0]}`;
    }

    return domainName;
  } catch {
    return url;
  }
}

/**
 * Get available websites (predefined catalog + user-added custom websites)
 * along with the user's current selection state.
 */
export async function getTargetWebsites(
  _req: Request,
  res: Response
): Promise<void> {
  try {
    const selection = await TargetWebsiteSelection.findOne({
      userId: TEMP_USER_ID,
    });

    const selectedSiteIds = new Set(selection?.siteIds ?? []);

    // 1. Predefined demo websites
    const catalogWebsites = targetSites.map((site) => ({
      id: site.id,
      name: site.name,
      url: site.url,
      enabled: site.enabled,
      isCustom: false,
      selected: selectedSiteIds.has(site.id),
    }));

    // 2. User-created custom websites from MongoDB
    const customWebsitesDocs = await CustomTargetWebsite.find({
      userId: TEMP_USER_ID,
    }).sort({ createdAt: -1 });

    const customWebsites = customWebsitesDocs.map((site) => ({
      id: site._id.toString(),
      name: site.name,
      url: site.url,
      enabled: site.enabled,
      isCustom: true,
      selected: selectedSiteIds.has(site._id.toString()),
      createdAt: site.createdAt,
    }));

    // Return custom websites first, followed by catalog/demo websites
    const allWebsites = [...customWebsites, ...catalogWebsites];

    res.status(200).json({
      success: true,
      data: allWebsites,
    });
  } catch (error) {
    console.error("Get target websites error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve target websites.",
    });
  }
}

/**
 * Add a new custom website URL (or multiple URLs in bulk).
 * Validates each URL for format and SSRF / internal IP security.
 */
export async function addCustomTargetWebsite(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const { url, urls, name } = req.body;

    // Support single URL or an array of URLs for bulk addition
    const rawUrls: string[] = Array.isArray(urls)
      ? urls
      : typeof url === "string"
      ? [url]
      : [];

    if (rawUrls.length === 0) {
      res.status(400).json({
        success: false,
        message: "Please provide a valid website URL or an array of URLs.",
      });
      return;
    }

    const createdWebsites = [];
    const errors: Array<{ url: string; error: string }> = [];
    const newlyAddedIds: string[] = [];

    for (const rawUrl of rawUrls) {
      // Validate URL with SSRF and scheme security
      const validation = await validateTargetUrl(rawUrl, {
        allowLocalDemos: false,
      });

      if (!validation.isValid || !validation.normalizedUrl) {
        errors.push({
          url: rawUrl,
          error: validation.error || "Invalid or disallowed URL.",
        });
        continue;
      }

      const normalizedUrl = validation.normalizedUrl;

      // Check if already registered by this user
      const existing = await CustomTargetWebsite.findOne({
        userId: TEMP_USER_ID,
        url: normalizedUrl,
      });

      if (existing) {
        newlyAddedIds.push(existing._id.toString());
        createdWebsites.push(existing);
        continue;
      }

      const websiteName =
        typeof name === "string" && name.trim() && rawUrls.length === 1
          ? name.trim()
          : deriveWebsiteName(normalizedUrl);

      const created = await CustomTargetWebsite.create({
        userId: TEMP_USER_ID,
        name: websiteName,
        url: normalizedUrl,
        enabled: true,
        isCustom: true,
      });

      newlyAddedIds.push(created._id.toString());
      createdWebsites.push(created);
    }

    if (createdWebsites.length === 0 && errors.length > 0) {
      res.status(400).json({
        success: false,
        message: errors[0].error,
        errors,
      });
      return;
    }

    // Automatically select the newly added websites in the user's selection
    if (newlyAddedIds.length > 0) {
      await TargetWebsiteSelection.findOneAndUpdate(
        { userId: TEMP_USER_ID },
        { $addToSet: { siteIds: { $each: newlyAddedIds } } },
        { upsert: true, new: true }
      );
    }

    res.status(201).json({
      success: true,
      message: `Successfully added ${createdWebsites.length} website(s).`,
      data: createdWebsites,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error("Add custom target website error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to add target website.",
    });
  }
}

/**
 * Delete a custom target website by ID.
 * Also removes its ID from the user's active selection.
 */
export async function deleteCustomTargetWebsite(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const rawId = req.params.id;
    const siteId = Array.isArray(rawId) ? rawId[0] : rawId;

    if (!siteId || !mongoose.Types.ObjectId.isValid(siteId)) {
      res.status(400).json({
        success: false,
        message: "Invalid target website ID.",
      });
      return;
    }

    const deleted = await CustomTargetWebsite.findOneAndDelete({
      _id: siteId,
      userId: TEMP_USER_ID,
    });

    if (!deleted) {
      res.status(404).json({
        success: false,
        message: "Target website not found or already deleted.",
      });
      return;
    }

    // Remove from user's selection
    await TargetWebsiteSelection.updateOne(
      { userId: TEMP_USER_ID },
      { $pull: { siteIds: siteId } }
    );

    res.status(200).json({
      success: true,
      message: "Target website deleted successfully.",
    });
  } catch (error) {
    console.error("Delete custom target website error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete target website.",
    });
  }
}

/**
 * Save the user's selected websites.
 * Validates IDs against both predefined catalog websites and user's custom websites.
 */
export async function updateTargetWebsiteSelection(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const { siteIds } = req.body;

    if (
      !Array.isArray(siteIds) ||
      !siteIds.every((id: unknown) => typeof id === "string")
    ) {
      res.status(400).json({
        success: false,
        message: "siteIds must be an array of website IDs.",
      });
      return;
    }

    // Remove duplicate IDs
    const uniqueSiteIds = [...new Set(siteIds)];

    // 1. Available predefined catalog IDs
    const availableCatalogIds = new Set(targetSites.map((site) => site.id));

    // 2. Available user custom website IDs
    const userCustomWebsites = await CustomTargetWebsite.find({
      userId: TEMP_USER_ID,
    }).select("_id");

    const availableCustomIds = new Set(
      userCustomWebsites.map((doc) => doc._id.toString())
    );

    const invalidSiteIds = uniqueSiteIds.filter(
      (id) => !availableCatalogIds.has(id) && !availableCustomIds.has(id)
    );

    if (invalidSiteIds.length > 0) {
      res.status(400).json({
        success: false,
        message: "Some website IDs are invalid or do not exist.",
        invalidSiteIds,
      });
      return;
    }

    const selection = await TargetWebsiteSelection.findOneAndUpdate(
      { userId: TEMP_USER_ID },
      { $set: { siteIds: uniqueSiteIds } },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    res.status(200).json({
      success: true,
      message: "Website selection saved successfully.",
      data: selection,
    });
  } catch (error) {
    console.error("Update target website selection error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to save website selection.",
    });
  }
}
