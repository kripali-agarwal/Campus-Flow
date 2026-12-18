
import { useState } from "react";
import Requests from "./Requests";
import AdminRequests from "./AdminRequests";
import ApproverRequests from "./ApproverRequests";

const dashboardModules = {
  admin: [
    {
      title: "User Management",
      description: "Create and manage staff and student accounts."
    },
    {
      title: "Request Administration",
      description: "Review submitted requests and assign approval workflows.",
      action: "adminRequests"
    },
    {
      title: "Department Management",
      description: "Manage school departments and assignments."
    },
    {
      title: "System Overview",
      description: "View the overall activity of CampusFlow."
    },
    {
      title: "My Approvals",
      description: "Review requests assigned to you.",
      action: "approvals"
    }
  ],

  principal: [
    {
      title: "Pending Approvals",
      description: "Review requests awaiting approval."
    },
    {
      title: "School Requests",
      description: "View requests submitted across the school."
    },
    {
      title: "Reports",
      description: "Review school-wide request activity."
    },
    {
      title: "My Approvals",
      description: "Review requests assigned to you.",
      action: "approvals"
    }
  ],

  teacher: [
    {
      title: "Submit an Indent",
      description: "Request materials and other school requirements.",
      action: "requests"
    },
    {
      title: "My Requests",
      description: "Track the status of your submitted requests.",
      action: "requests"
    },
    {
      title: "On-Duty Requests",
      description: "Submit requirements for school events.",
      action: "requests"
    },
    {
      title: "Printing Requests",
      description: "Request photocopying and printing services.",
      action: "requests"
    },
    {
      title: "My Approvals",
      description: "Review requests assigned to you.",
      action: "approvals"
    }
  ],

  stores: [
    {
      title: "Inventory",
      description: "View and manage available stock."
    },
    {
      title: "Procurement",
      description: "Manage purchasing and restocking."
    },
    {
      title: "Distribution",
      description: "Track materials issued to departments."
    },
    {
      title: "My Approvals",
      description: "Review requests assigned to you.",
      action: "approvals"
    }
  ],

  student: [
    {
      title: "Submit a Request",
      description: "Submit an eligible student request.",
      action: "requests"
    },
    {
      title: "My Requests",
      description: "Track your submitted requests.",
      action: "requests"
    }
  ]
};

function Dashboard({ user, onLogout }) {
  const role = user.role?.toLowerCase();
  const modules = dashboardModules[role] || [];

  const [activePage, setActivePage] = useState("dashboard");

  if (activePage === "requests") {
    return (
      <Requests onBack={() => setActivePage("dashboard")} />
    );
  }

  if (activePage === "adminRequests") {
    return (
      <AdminRequests onBack={() => setActivePage("dashboard")} />
    );
  }

  if (activePage === "approvals") {
    return (
      <ApproverRequests onBack={() => setActivePage("dashboard")} />
    );
  }

  return (
    <main style={{
      maxWidth: "1100px",
      margin: "0 auto",
      padding: "32px",
      fontFamily: "Arial, sans-serif"
    }}>
      <header style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "16px",
        borderBottom: "1px solid #ddd",
        paddingBottom: "20px"
      }}>
        <div>
          <h1>CampusFlow</h1>
          <p>School Indent Management System</p>
        </div>

        <button onClick={onLogout}>Log out</button>
      </header>

      <section style={{ marginTop: "32px" }}>
        <h2>Welcome, {user.full_name}!</h2>
        <p>
          You are logged in as <strong>{user.role}</strong>.
        </p>

        <div style={{
          backgroundColor: "#f3f4f6",
          padding: "20px",
          borderRadius: "10px",
          marginTop: "24px"
        }}>
          <h3>Your Account</h3>
          <p><strong>Name:</strong> {user.full_name}</p>
          <p><strong>Email:</strong> {user.email}</p>
          <p><strong>Role:</strong> {user.role}</p>
        </div>
      </section>

      <section style={{ marginTop: "36px" }}>
        <h2>Your Dashboard</h2>

        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "20px",
          marginTop: "20px"
        }}>
          {modules.map((module) => (
            <article
              key={module.title}
              style={{
                border: "1px solid #ddd",
                borderRadius: "10px",
                padding: "20px",
                backgroundColor: "#fff"
              }}
            >
              <h3>{module.title}</h3>
              <p>{module.description}</p>

              {module.action === "requests" ? (
                <button onClick={() => setActivePage("requests")}>
                  Open Request Management
                </button>
              ) : module.action === "adminRequests" ? (
                <button onClick={() => setActivePage("adminRequests")}>
                  Manage Requests
                </button>
              ) : module.action === "approvals" ? (
                <button onClick={() => setActivePage("approvals")}>
                  Open My Approvals
                </button>
              ) : (
                <span style={{
                  color: "#777",
                  fontSize: "13px"
                }}>
                  Coming in a future sprint
                </span>
              )}
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

export default Dashboard;
