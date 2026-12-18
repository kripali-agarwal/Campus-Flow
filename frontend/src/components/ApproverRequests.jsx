
import { useEffect, useMemo, useState } from "react";
import {
  getMyApprovals,
  getApprovalHistory,
  submitApprovalDecision,
} from "../services/api";

function ApproverRequests({ onBack }) {
  const token = localStorage.getItem("campusflow_token");

  const [requests, setRequests] = useState([]);
  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useState([]);

  const [comments, setComments] = useState("");
  const [decision, setDecision] = useState("");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadApprovals() {
    setLoading(true);
    setError("");

    try {
      const data = await getMyApprovals(token);
      setRequests(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadApprovals();
  }, []);

  const filteredRequests = useMemo(() => {
    const searchText = search.toLowerCase();

    return requests.filter(
      (request) =>
        request.title?.toLowerCase().includes(searchText) ||
        request.request_number?.toLowerCase().includes(searchText)
    );
  }, [requests, search]);

  function formatStatus(status) {
    return (status || "unknown").replaceAll("_", " ").toUpperCase();
  }

  function getStatusColor(status) {
    switch (status) {
      case "approved":
        return "#15803d";
      case "rejected":
      case "cancelled":
        return "#dc2626";
      case "pending":
      case "pending_approval":
        return "#b45309";
      default:
        return "#64748b";
    }
  }

  function formatDate(date) {
    if (!date) return "Not available";
    return new Date(date).toLocaleString();
  }

  async function openRequest(request) {
    setSelected(request);
    setComments("");
    setDecision("");
    setHistory([]);
    setMessage("");
    setError("");
    setLoadingHistory(true);

    try {
      const data = await getApprovalHistory(token, request.request_id);
      setHistory(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingHistory(false);
    }
  }

  async function handleDecision() {
    if (!selected || !decision) {
      setError("Choose approve or reject first.");
      return;
    }

    const action = decision === "approved" ? "approve" : "reject";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} request ${selected.request_number}?`
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await submitApprovalDecision(
        token,
        selected.request_id,
        decision,
        comments
      );

      setMessage(
        decision === "approved"
          ? "Request approved successfully."
          : "Request rejected successfully."
      );

      setSelected(null);
      setHistory([]);
      setComments("");
      setDecision("");

      await loadApprovals();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main
      style={{
        maxWidth: "1200px",
        margin: "0 auto",
        padding: "30px",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <button onClick={onBack}>← Back to Dashboard</button>

      <h1>My Approvals</h1>
      <p>
        Review requests assigned to you and record your approval decisions.
      </p>

      {error && (
        <div style={{ color: "#991b1b", background: "#fee2e2", padding: "12px", borderRadius: "6px", marginTop: "15px" }}>
          {error}
        </div>
      )}

      {message && (
        <div style={{ color: "#166534", background: "#dcfce7", padding: "12px", borderRadius: "6px", marginTop: "15px" }}>
          {message}
        </div>
      )}

      <div
        style={{
          border: "1px solid #ddd",
          borderRadius: "9px",
          padding: "18px",
          marginTop: "22px",
        }}
      >
        <p style={{ margin: 0, color: "#64748b" }}>
          Your pending approvals
        </p>
        <h2 style={{ margin: "5px 0" }}>{requests.length}</h2>
      </div>

      <div style={{ display: "flex", gap: "12px", marginTop: "20px", flexWrap: "wrap" }}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search requests..."
          style={{ flex: 1, minWidth: "200px", padding: "10px" }}
        />

        <button onClick={loadApprovals} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {loading ? (
        <p>Loading your pending approvals...</p>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
            gap: "24px",
            marginTop: "25px",
            alignItems: "start",
          }}
        >
          <section>
            <h2>Pending ({filteredRequests.length})</h2>

            {filteredRequests.length === 0 ? (
              <p>You have no matching pending approvals.</p>
            ) : (
              filteredRequests.map((request) => (
                <article
                  key={request.approval_id}
                  onClick={() => openRequest(request)}
                  style={{
                    border:
                      selected?.approval_id === request.approval_id
                        ? "2px solid #2563eb"
                        : "1px solid #ddd",
                    borderRadius: "8px",
                    padding: "16px",
                    marginBottom: "12px",
                    cursor: "pointer",
                    background: "#fff",
                  }}
                >
                  <h3>{request.title}</h3>
                  <p>{request.request_number}</p>
                  <p>Category: {request.category}</p>
                  <p>Approval step: {request.step_order}</p>
                  <p>
                    Status:{" "}
                    <strong style={{ color: getStatusColor("pending") }}>
                      Awaiting your decision
                    </strong>
                  </p>
                </article>
              ))
            )}
          </section>

          <section
            style={{
              border: "1px solid #ddd",
              borderRadius: "9px",
              padding: "20px",
              minWidth: 0,
            }}
          >
            {!selected ? (
              <>
                <h2>Request Details</h2>
                <p>Select a pending request to review it.</p>
              </>
            ) : (
              <>
                <h2>{selected.title}</h2>

                <p>
                  <strong>Request ID:</strong> {selected.request_number}
                </p>

                <p>
                  <strong>Category:</strong> {selected.category}
                </p>

                <p>
                  <strong>Request status:</strong>{" "}
                  {formatStatus(selected.request_status)}
                </p>

                <p>
                  <strong>Description:</strong>
                </p>

                <p style={{ whiteSpace: "pre-wrap" }}>
                  {selected.description}
                </p>

                <hr />

                <h3>Approval History</h3>

                {loadingHistory ? (
                  <p>Loading approval history...</p>
                ) : history.length === 0 ? (
                  <p>No approval history available.</p>
                ) : (
                  history.map((step) => (
                    <article
                      key={step.id}
                      style={{
                        borderLeft: `4px solid ${getStatusColor(step.status)}`,
                        background: "#f8fafc",
                        padding: "12px",
                        marginBottom: "12px",
                      }}
                    >
                      <strong>Step {step.step_order}</strong>
                      <p>Approver role: {step.approver_role || "Not specified"}</p>
                      <p>
                        Status: {formatStatus(step.status)}
                      </p>
                      <p>Comments: {step.comments || "No comments"}</p>
                      <p>Action date: {formatDate(step.acted_at)}</p>
                    </article>
                  ))
                )}

                <hr />

                <h3>Your Decision</h3>

                <p>
                  You are assigned to approval step{" "}
                  <strong>{selected.step_order}</strong>.
                </p>

                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => setDecision("approved")}
                    style={{
                      background: decision === "approved" ? "#15803d" : "#e5e7eb",
                      color: decision === "approved" ? "white" : "#111827",
                      border: "none",
                      borderRadius: "6px",
                      padding: "10px 16px",
                    }}
                  >
                    Approve
                  </button>

                  <button
                    type="button"
                    onClick={() => setDecision("rejected")}
                    style={{
                      background: decision === "rejected" ? "#dc2626" : "#e5e7eb",
                      color: decision === "rejected" ? "white" : "#111827",
                      border: "none",
                      borderRadius: "6px",
                      padding: "10px 16px",
                    }}
                  >
                    Reject
                  </button>
                </div>

                <label style={{ display: "block", marginTop: "18px" }}>
                  Comments
                  <textarea
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    rows={4}
                    placeholder="Add comments or explain your decision..."
                    style={{
                      display: "block",
                      width: "100%",
                      padding: "10px",
                      marginTop: "8px",
                      boxSizing: "border-box",
                    }}
                  />
                </label>

                {decision && (
                  <p>
                    Selected decision:{" "}
                    <strong>{formatStatus(decision)}</strong>
                  </p>
                )}

                <button
                  onClick={handleDecision}
                  disabled={saving || !decision || loadingHistory}
                  style={{
                    marginTop: "16px",
                    background: decision === "rejected" ? "#dc2626" : "#15803d",
                    color: "white",
                    border: "none",
                    borderRadius: "6px",
                    padding: "11px 18px",
                  }}
                >
                  {saving ? "Saving decision..." : "Submit Decision"}
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

export default ApproverRequests;
