
import { useEffect, useMemo, useState } from "react";
import {
  getAllRequests,
  getAllUsers,
  assignApprovalSteps,
  getApprovalHistory,
  getRequestAuditHistory,
} from "../services/api";

function AdminRequests({ onBack }) {
  const token = localStorage.getItem("campusflow_token");

  const [requests, setRequests] = useState([]);
  const [users, setUsers] = useState([]);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [selectedApprovers, setSelectedApprovers] = useState([]);

  const [approvalHistory, setApprovalHistory] = useState([]);
  const [auditHistory, setAuditHistory] = useState([]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [requestData, userData] = await Promise.all([
        getAllRequests(token),
        getAllUsers(token),
      ]);

      setRequests(requestData);
      setUsers(userData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const filteredRequests = useMemo(() => {
    return requests.filter((request) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        request.title?.toLowerCase().includes(searchText) ||
        request.request_number?.toLowerCase().includes(searchText) ||
        String(request.id).includes(searchText);

      const matchesStatus =
        statusFilter === "all" || request.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [requests, search, statusFilter]);

  function getUser(userId) {
    return users.find((user) => user.id === userId);
  }

  function getUserName(userId) {
    if (userId === null || userId === undefined) {
      return "System";
    }

    const user = getUser(userId);
    return user ? user.full_name : `User #${userId}`;
  }

  function getUserRole(user) {
    if (!user) return "Unknown role";

    return typeof user.role === "object"
      ? user.role?.name || "Unknown role"
      : user.role || "Unknown role";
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
    return (status || "unknown")
      .replaceAll("_", " ")
      .toUpperCase();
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
      // Details are plain text.
    }

    return details;
  }

  function getAuditColor(action) {
    if (!action) return "#64748b";

    if (
      action.includes("rejected") ||
      action.includes("withdrawn")
    ) {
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

  async function openRequest(request) {
    setSelectedRequest(request);
    setSelectedApprovers([]);
    setApprovalHistory([]);
    setAuditHistory([]);
    setError("");
    setMessage("");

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

  function toggleApprover(userId) {
    setSelectedApprovers((current) =>
      current.includes(userId)
        ? current.filter((id) => id !== userId)
        : [...current, userId]
    );
  }

  function moveApprover(userId, direction) {
    setSelectedApprovers((current) => {
      const index = current.indexOf(userId);
      const newIndex = index + direction;

      if (
        index === -1 ||
        newIndex < 0 ||
        newIndex >= current.length
      ) {
        return current;
      }

      const updated = [...current];

      [updated[index], updated[newIndex]] = [
        updated[newIndex],
        updated[index],
      ];

      return updated;
    });
  }

  async function handleAssign() {
    if (!selectedRequest || selectedApprovers.length === 0) {
      setError("Select at least one approver.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const history = await assignApprovalSteps(
        token,
        selectedRequest.id,
        selectedApprovers
      );

      setApprovalHistory(history);
      setSelectedApprovers([]);

      setMessage("Approval workflow assigned successfully.");

      const updatedRequest = {
        ...selectedRequest,
        status: "pending_approval",
      };

      setSelectedRequest(updatedRequest);

      setRequests((previous) =>
        previous.map((item) =>
          item.id === selectedRequest.id
            ? updatedRequest
            : item
        )
      );

      // Refresh audit history after assigning approvers.
      const updatedAudit = await getRequestAuditHistory(
        token,
        selectedRequest.id
      );

      setAuditHistory(updatedAudit);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const submittedCount = requests.filter(
    (request) => request.status === "submitted"
  ).length;

  const pendingCount = requests.filter(
    (request) => request.status === "pending_approval"
  ).length;

  const completedCount = requests.filter(
    (request) =>
      request.status === "approved" ||
      request.status === "rejected"
  ).length;

  return (
    <main
      style={{
        maxWidth: "1250px",
        margin: "0 auto",
        padding: "30px",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <button onClick={onBack}>← Back to Dashboard</button>

      <h1>Request Administration</h1>

      <p>
        Review school requests, manage approval sequences and monitor
        request progress.
      </p>

      {error && (
        <div
          style={{
            color: "#991b1b",
            background: "#fee2e2",
            padding: "12px",
            borderRadius: "6px",
            marginTop: "15px",
          }}
        >
          {error}
        </div>
      )}

      {message && (
        <div
          style={{
            color: "#166534",
            background: "#dcfce7",
            padding: "12px",
            borderRadius: "6px",
            marginTop: "15px",
          }}
        >
          {message}
        </div>
      )}

      {/* STATISTICS */}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: "15px",
          marginTop: "25px",
        }}
      >
        {[
          ["Total Requests", requests.length, "#334155"],
          ["Awaiting Assignment", submittedCount, "#2563eb"],
          ["Under Approval", pendingCount, "#b45309"],
          ["Completed Decisions", completedCount, "#15803d"],
        ].map(([label, value, color]) => (
          <div
            key={label}
            style={{
              border: "1px solid #ddd",
              borderRadius: "9px",
              padding: "17px",
            }}
          >
            <p style={{ margin: 0, color: "#64748b" }}>
              {label}
            </p>

            <h2 style={{ color, marginBottom: 0 }}>
              {value}
            </h2>
          </div>
        ))}
      </div>

      {/* SEARCH AND FILTERS */}

      <div
        style={{
          marginTop: "25px",
          display: "flex",
          gap: "12px",
          flexWrap: "wrap",
        }}
      >
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by title or request ID..."
          style={{
            flex: "1",
            minWidth: "220px",
            padding: "10px",
          }}
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ padding: "10px" }}
        >
          <option value="all">All statuses</option>
          <option value="submitted">Submitted</option>
          <option value="pending_approval">Pending approval</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <button onClick={loadData} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* MAIN CONTENT */}

      {loading ? (
        <p>Loading requests and users...</p>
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
          {/* REQUEST LIST */}

          <section>
            <h2>All Requests ({filteredRequests.length})</h2>

            {filteredRequests.length === 0 ? (
              <p>No matching requests found.</p>
            ) : (
              filteredRequests.map((request) => (
                <article
                  key={request.id}
                  onClick={() => openRequest(request)}
                  style={{
                    border:
                      selectedRequest?.id === request.id
                        ? "2px solid #2563eb"
                        : "1px solid #ddd",
                    borderRadius: "8px",
                    padding: "15px",
                    marginBottom: "12px",
                    cursor: "pointer",
                    background: "#fff",
                  }}
                >
                  <h3>{request.title}</h3>

                  <p>{request.request_number}</p>

                  <p>
                    Requester: {getUserName(request.requester_id)}
                  </p>

                  <p>Category: {request.category}</p>

                  <p>
                    Status:{" "}
                    <strong
                      style={{
                        color: getStatusColor(request.status),
                      }}
                    >
                      {formatStatus(request.status)}
                    </strong>
                  </p>
                </article>
              ))
            )}
          </section>

          {/* REQUEST DETAILS */}

          <section
            style={{
              border: "1px solid #ddd",
              borderRadius: "9px",
              padding: "20px",
              minWidth: 0,
            }}
          >
            {!selectedRequest ? (
              <>
                <h2>Request Details</h2>
                <p>
                  Select a request to inspect it and manage its workflow.
                </p>
              </>
            ) : (
              <>
                <h2>{selectedRequest.title}</h2>

                <p>
                  <strong>Request ID:</strong>{" "}
                  {selectedRequest.request_number}
                </p>

                <p>
                  <strong>Requester:</strong>{" "}
                  {getUserName(selectedRequest.requester_id)}
                </p>

                <p>
                  <strong>Category:</strong>{" "}
                  {selectedRequest.category}
                </p>

                <p>
                  <strong>Status:</strong>{" "}
                  <span
                    style={{
                      color: getStatusColor(selectedRequest.status),
                      fontWeight: "bold",
                    }}
                  >
                    {formatStatus(selectedRequest.status)}
                  </span>
                </p>

                <p>
                  <strong>Submitted:</strong>{" "}
                  {formatDate(selectedRequest.submitted_at)}
                </p>

                <h3>Description</h3>

                <p style={{ whiteSpace: "pre-wrap" }}>
                  {selectedRequest.description}
                </p>

                <hr />

                {/* APPROVAL ASSIGNMENT */}

                <h3>Assign Approval Sequence</h3>

                {selectedRequest.status === "submitted" ? (
                  <>
                    <p>
                      Select approvers, then arrange them in the order
                      they should review this request.
                    </p>

                    <div
                      style={{
                        maxHeight: "260px",
                        overflowY: "auto",
                      }}
                    >
                      {users
                        .filter(
                          (user) =>
                            user.is_active !== false &&
                            user.id !== selectedRequest.requester_id
                        )
                        .map((user) => {
                          const position = selectedApprovers.indexOf(
                            user.id
                          );

                          return (
                            <label
                              key={user.id}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "9px",
                                padding: "9px",
                                borderBottom: "1px solid #eee",
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={position !== -1}
                                onChange={() => toggleApprover(user.id)}
                              />

                              <span style={{ flex: 1 }}>
                                {user.full_name} ({getUserRole(user)})
                              </span>

                              {position !== -1 && (
                                <span
                                  style={{
                                    display: "flex",
                                    gap: "4px",
                                  }}
                                >
                                  <button
                                    type="button"
                                    disabled={position === 0}
                                    onClick={(event) => {
                                      event.preventDefault();
                                      event.stopPropagation();
                                      moveApprover(user.id, -1);
                                    }}
                                  >
                                    ↑
                                  </button>

                                  <button
                                    type="button"
                                    disabled={
                                      position ===
                                      selectedApprovers.length - 1
                                    }
                                    onClick={(event) => {
                                      event.preventDefault();
                                      event.stopPropagation();
                                      moveApprover(user.id, 1);
                                    }}
                                  >
                                    ↓
                                  </button>
                                </span>
                              )}
                            </label>
                          );
                        })}
                    </div>

                    <h4>Selected sequence</h4>

                    {selectedApprovers.length === 0 ? (
                      <p>No approvers selected.</p>
                    ) : (
                      selectedApprovers.map((id, index) => (
                        <p key={id}>
                          {index + 1}. {getUserName(id)}
                        </p>
                      ))
                    )}

                    <button
                      onClick={handleAssign}
                      disabled={
                        saving || selectedApprovers.length === 0
                      }
                      style={{ marginTop: "12px" }}
                    >
                      {saving
                        ? "Assigning..."
                        : "Assign Approval Workflow"}
                    </button>
                  </>
                ) : (
                  <p>
                    The approval sequence cannot be changed in the
                    current request status.
                  </p>
                )}

                <hr />

                {/* APPROVAL HISTORY */}

                <h3>Approval History</h3>

                {loadingHistory ? (
                  <p>Loading approval history...</p>
                ) : approvalHistory.length === 0 ? (
                  <p>No approval steps have been assigned.</p>
                ) : (
                  approvalHistory.map((step) => (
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

                      <p>
                        Approver: {getUserName(step.approver_id)}
                      </p>

                      <p>Status: {formatStatus(step.status)}</p>

                      <p>
                        Comments: {step.comments || "No comments"}
                      </p>

                      <p>
                        Action date: {formatDate(step.acted_at)}
                      </p>
                    </article>
                  ))
                )}

                <hr />

                {/* ADMIN AUDIT HISTORY */}

                <h3>Administrative Audit History</h3>

                <p style={{ color: "#64748b" }}>
                  Chronological record of actions performed on this
                  request.
                </p>

                {loadingAudit ? (
                  <p>Loading audit history...</p>
                ) : auditHistory.length === 0 ? (
                  <p>No audit events recorded.</p>
                ) : (
                  <div style={{ marginTop: "18px" }}>
                    {auditHistory.map((event) => (
                      <article
                        key={event.id}
                        style={{
                          display: "flex",
                          gap: "12px",
                          marginBottom: "15px",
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
                            minWidth: 0,
                            background: "#f8fafc",
                            border: "1px solid #e2e8f0",
                            borderRadius: "7px",
                            padding: "13px",
                          }}
                        >
                          <h4 style={{ marginTop: 0 }}>
                            {formatAction(event.action)}
                          </h4>

                          <p>
                            <strong>Performed by:</strong>{" "}
                            {getUserName(event.actor_id)}
                          </p>

                          <p>
                            <strong>Recorded:</strong>{" "}
                            {formatDate(event.created_at)}
                          </p>

                          <p style={{ overflowWrap: "anywhere" }}>
                            <strong>Details:</strong>{" "}
                            {formatAuditDetails(event.details)}
                          </p>

                          <small style={{ color: "#64748b" }}>
                            Audit Event #{event.id}
                          </small>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

export default AdminRequests;
