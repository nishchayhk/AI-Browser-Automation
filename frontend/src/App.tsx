
import { useState } from "react";
import {
  LayoutDashboard,
  Building2,
  Globe,
  History,
  Settings,
  Bell,
  Search,
  Menu,
  Bot,
} from "lucide-react";

import CompanyProfile from "./components/CompanyProfile";
import TargetWebsites from "./components/TargetWebsites";
import AutomationOverview from "./components/AutomationOverview";
import AutomationHistory from "./components/AutomationHistory";
import "./App.css";

type Tab = "overview" | "company" | "websites" | "history";

function App() {
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navigation = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "company", label: "Company Profile", icon: Building2 },
    { id: "websites", label: "Target Websites", icon: Globe },
    { id: "history", label: "Automation History", icon: History },
  ] as const;

  return (
    <div className="app-container">
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">
            <Bot size={25} />
          </div>
          <div>
            <h2>AutoPilot AI</h2>
            <span>Browser Automation</span>
          </div>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="navigation">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={`nav-item ${
                  activeTab === item.id ? "active" : ""
                }`}
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <button className="nav-item">
            <Settings size={19} />
            <span>Settings</span>
          </button>

          <div className="user-card">
            <div className="avatar">D</div>
            <div className="user-info">
              <strong>Demo User</strong>
              <span>Administrator</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button
            className="mobile-menu"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            <Menu size={22} />
          </button>

          <div className="breadcrumb">
            Workspace <span>/</span>{" "}
            {navigation.find((item) => item.id === activeTab)?.label}
          </div>

          <div className="topbar-actions">
            <button className="icon-button">
              <Search size={19} />
            </button>
            <button className="icon-button">
              <Bell size={19} />
            </button>
            <div className="top-avatar">D</div>
          </div>
        </header>

        <div className="page-content">
          {activeTab === "overview" && <AutomationOverview />}

          {activeTab === "company" && <CompanyProfile />}

          {activeTab === "websites" && <TargetWebsites />}

          {activeTab === "history" && <AutomationHistory />}
        </div>
      </main>
    </div>
  );
}


// function AutomationHistory() {
//   return (
//     <div className="page-heading">
//       <div>
//         <span className="eyebrow">ACTIVITY</span>
//         <h1>Automation History</h1>
//         <p>Review your previous automation jobs and their results.</p>
//       </div>
//     </div>
//   );
// }

export default App;
