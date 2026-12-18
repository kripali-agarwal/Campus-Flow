
import { useEffect, useState } from "react";
import {
  createRequest,
  getMyRequests,
  getApprovalHistory,
  getRequestAuditHistory,
  cancelRequest,
} from "../services/api";

function Requests({ onBack }) {
  const token = localStorage.getItem("campusflow_token");

  const [requests, setRequests] = useState([]);
  const [selectedRequest, setSelectedRequest] = useState(null);

  const [approvalHistory, setApprovalHistory] = useState([]);
  const [auditHistory, setAuditHistory] = useState([]);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("general_acquisition");

  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [cancellingId, setCancellingId] = useState(null);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadRequests() {
    try {
      const data = await getMyRequests(token);
      setRequests(data);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadRequests();
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setMessage("");

    try {
      await createRequest(token, {
        title,
        description,
        category,
      });

      setTitle("");
      setDescription("");
      setCategory("general_acquisition");

      setMessage("Your request has been submitted successfully!");

      await loadRequests();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSelectRequest(request) {
    setSelectedRequest(request);

    setApprovalHistory([]);
    setAuditHistory([]);

    setError("");
    setLoadingHistory(true);
    setLoadingAudit(true);

    const [approvalResult, auditResult] = await Promise.allSettled([
      getApprovalHistory(token, request.id),
      getRequestAuditHistory(token, request.id),
    ]);

    if (approvalResult.status === "fulfilled") {
      setApprovalHistory(approvalResult.value);
    } else {
      setError(
        `Approval history: ${approvalResult.reason.message}`
      );
    }

    if (auditResult.status === "fulfilled") {
      setAuditHistory(auditResult.value);
    } else {
      setError((previous) =>
        previous
          ? `${previous} | Audit history: ${auditResult.reason.message}`
          : `Audit history: ${auditResult.reason.message}`
      );
    }

    setLoadingHistory(false);
    setLoadingAudit(false);
  }

  async function handleCancel(request) {
    const confirmed = window.confirm(
      `Withdraw request ${request.request_number}? This action cannot be undone.`
    );

    if (!confirmed) return;

    setCancellingId(request.id);
    setError("");
    setMessage("");

    try {
      const updatedRequest = await cancelRequest(token, request.id);

      setRequests((previous) =>
        previous.map((item) =>
          item.id === request.id ? updatedRequest : item
        )
      );

      setSelectedRequest(updatedRequest);
      setMessage("Request withdrawn successfully.");

      // Refresh audit history after withdrawal.
      const updatedAudit = await getRequestAuditHistory(
        token,
        request.id
      );

      setAuditHistory(updatedAudit);
    } catch (err) {
      setError(err.message);
    } finally {
      setCancellingId(null);
    }
  }

  function getStatusColor(status) {
    switch (status) {
      case "approved":
        return "#15803d";
      case "rejected":
      case "cancelled":
        return "#dc2626";
      case "pending_approval":
        return "#b45309";
      case "submitted":
        return "#2563eb";
      default:
        return "#64748b";
    }
  }

  function formatStatus(status) {
    if (!status) return "UNKNOWN";
    return status.replaceAll("_", " ").toUpperCase();
  }

  function formatDate(date) {
    if (!date) return "Not available";
    return new Date(date).toLocaleString();
  }

  function formatAction(action) {
    if (!action) return "Unknown event";

    return action
      .replaceAll("_", " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  function formatAuditDetails(details) {
    if (!details) return "No additional details.";

    try {
      const parsed = JSON.parse(details);

      if (typeof parsed === "object" && parsed !== null) {
        return Object.entries(parsed)
          .map(([key, value]) => {
            return `${formatAction(key)}: ${value}`;
          })
          .join(" | ");
      }
    } catch {
      // Details are ordinary text rather than JSON.
    }

    return details;
  }

  function getAuditColor(action) {
    if (!action) return "#64748b";

    if (action.includes("rejected") || action.includes("withdrawn")) {
      return "#dc2626";
    }

    if (action.includes("approved")) {
      return "#15803d";
    }

    if (action.includes("submitted")) {
      return "#2563eb";
    }

    return "#7c3aed";
  }

  return (
    <main
      style={{
        padding: "30px",
        maxWidth: "1100px",
        margin: "auto",
      }}
    >
      <button onClick={onBack}>← Back to Dashboard</button>

      <h1>Request Management</h1>
      <p>Submit, monitor and manage your school requests.</p>

      {error && (
        <div
          style={{
            background: "#fee2e2",
            color: "#991b1b",
            padding: "12px",
            borderRadius: "6px",
            marginBottom: "15px",
          }}
        >
          {error}
        </div>
      )}

      {message && (
        <div
          style={{
            background: "#dcfce7",
            color: "#166534",
            padding: "12px",
            borderRadius: "6px",
            marginBottom: "15px",
          }}
        >
          {message}
        </div>
      )}

      {/* NEW REQUEST FORM */}

      <section
        style={{
          border: "1px solid #ddd",
          borderRadius: "10px",
          padding: "22px",
          marginTop: "20px",
        }}
      >
        <h2>Submit a New Request</h2>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: "15px" }}>
            <label>Request Category</label>
            <br />

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              style={{ padding: "10px", width: "100%" }}
            >
              <option value="general_acquisition">
                General Acquisition
              </option>
              <option value="event_scheduling">
                Event Scheduling
              </option>
              <option value="printing">
                Printing & Photocopying
              </option>
              <option value="teacher_leave">
                Teacher Leave
              </option>
              <option value="on_duty">
                On-Duty
              </option>
            </select>
          </div>

          <div style={{ marginBottom: "15px" }}>
            <label>Request Title</label>
            <br />

            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              minLength={3}
              maxLength={200}
              required
              placeholder="Enter a clear request title"
              style={{
                width: "100%",
                padding: "10px",
                boxSizing: "border-box",
              }}
            />
          </div>

          <div style={{ marginBottom: "15px" }}>
            <label>Description</label>
            <br />

            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              minLength={5}
              required
              rows={5}
              placeholder="Explain your request and provide relevant details..."
              style={{
                width: "100%",
                padding: "10px",
                boxSizing: "border-box",
              }}
            />
          </div>

          <button type="submit" disabled={loading}>
            {loading ? "Submitting..." : "Submit Request"}
          </button>
        </form>
      </section>

      {/* MY REQUESTS */}

      <section style={{ marginTop: "35px" }}>
        <h2>My Requests</h2>

        {requests.length === 0 ? (
          <p>You haven't submitted any requests yet.</p>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: "15px",
            }}
          >
            {requests.map((request) => (
              <div
                key={request.id}
                style={{
                  border: "1px solid #ddd",
                  borderRadius: "9px",
                  padding: "17px",
                  background:
                    selectedRequest?.id === request.id
                      ? "#f0f7ff"
                      : "white",
                }}
              >
                <h3>{request.title}</h3>

                <p>
                  <strong>ID:</strong> {request.request_number}
                </p>

                <p>
                  <strong>Category:</strong>{" "}
                  {request.category.replaceAll("_", " ")}
                </p>

                <p>
                  <strong>Status:</strong>{" "}
                  <span
                    style={{
                      color: getStatusColor(request.status),
                      fontWeight: "bold",
                    }}
                  >
                    {formatStatus(request.status)}
                  </span>
                </p>

                <button
                  onClick={() => handleSelectRequest(request)}
                >
                  View Details
                </button>

                {request.status === "submitted" && (
                  <button
                    onClick={() => handleCancel(request)}
                    disabled={cancellingId !== null}
                    style={{
                      marginLeft: "8px",
                      background: "#dc2626",
                      color: "white",
                      border: "none",
                      padding: "8px 12px",
                      borderRadius: "5px",
                    }}
                  >
                    {cancellingId === request.id
                      ? "Withdrawing..."
                      : "Withdraw"}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SELECTED REQUEST DETAILS */}

      {selectedRequest && (
        <section
          style={{
            marginTop: "35px",
            border: "1px solid #ddd",
            borderRadius: "10px",
            padding: "22px",
          }}
        >
          <h2>Request Details</h2>

          <p>
            <strong>Request ID:</strong>{" "}
            {selectedRequest.request_number}
          </p>

          <p>
            <strong>Title:</strong> {selectedRequest.title}
          </p>

          <p>
            <strong>Category:</strong>{" "}
            {selectedRequest.category.replaceAll("_", " ")}
          </p>

          <p>
            <strong>Description:</strong>
          </p>

          <p>{selectedRequest.description}</p>

          <p>
            <strong>Submitted:</strong>{" "}
            {formatDate(selectedRequest.submitted_at)}
          </p>

          <p>
            <strong>Current Status:</strong>{" "}
            <span
              style={{
                color: getStatusColor(selectedRequest.status),
                fontWeight: "bold",
              }}
            >
              {formatStatus(selectedRequest.status)}
            </span>
          </p>

          <hr />

          {/* APPROVAL HISTORY */}

          <h2>Approval History</h2>

          {loadingHistory ? (
            <p>Loading approval history...</p>
          ) : approvalHistory.length === 0 ? (
            <p>
              No approval steps have been assigned to this request yet.
            </p>
          ) : (
            <div>
              {approvalHistory.map((step) => (
                <div
                  key={step.id}
                  style={{
                    borderLeft: `4px solid ${getStatusColor(step.status)}`,
                    padding: "12px 16px",
                    marginBottom: "15px",
                    background: "#f8fafc",
                    borderRadius: "5px",
                  }}
                >
                  <h3>Approval Step {step.step_order}</h3>

                  <p>
                    <strong>Approver Role:</strong>{" "}
                    {step.approver_role || "Not specified"}
                  </p>

                  <p>
                    <strong>Status:</strong>{" "}
                    {formatStatus(step.status)}
                  </p>

                  <p>
                    <strong>Decision Date:</strong>{" "}
                    {formatDate(step.acted_at)}
                  </p>

                  {step.comments && (
                    <p>
                      <strong>Comments:</strong> {step.comments}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          <hr />

          {/* NEW AUDIT HISTORY */}

          <h2>Request Audit History</h2>

          <p style={{ color: "#64748b" }}>
            A chronological record of actions performed on this request.
          </p>

          {loadingAudit ? (
            <p>Loading audit history...</p>
          ) : auditHistory.length === 0 ? (
            <p>No audit events have been recorded for this request yet.</p>
          ) : (
            <div style={{ marginTop: "20px" }}>
              {auditHistory.map((event) => (
                <div
                  key={event.id}
                  style={{
                    display: "flex",
                    gap: "15px",
                    marginBottom: "18px",
                    alignItems: "stretch",
                  }}
                >
                  <div
                    style={{
                      width: "4px",
                      flexShrink: 0,
                      background: getAuditColor(event.action),
                      borderRadius: "5px",
                    }}
                  />

                  <div
                    style={{
                      flex: 1,
                      background: "#f8fafc",
                      border: "1px solid #e2e8f0",
                      borderRadius: "7px",
                      padding: "14px 17px",
                    }}
                  >
                    <h3 style={{ marginTop: 0 }}>
                      {formatAction(event.action)}
                    </h3>

                    <p>
                      <strong>Recorded:</strong>{" "}
                      {formatDate(event.created_at)}
                    </p>

                    <p>
                      <strong>Actor ID:</strong>{" "}
                      {event.actor_id ?? "System"}
                    </p>

                    <p>
                      <strong>Details:</strong>{" "}
                      {formatAuditDetails(event.details)}
                    </p>

                    <small style={{ color: "#64748b" }}>
                      Audit Event #{event.id}
                    </small>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}

export default Requests;
