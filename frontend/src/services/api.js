
const API_BASE_URL = "http://127.0.0.1:8000";

// LOGIN

export async function login(email, password) {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Login failed");
  }

  return data;
}


// USER PROFILE

export async function getMyProfile(token) {
  const response = await fetch(`${API_BASE_URL}/auth/me`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Could not fetch profile");
  }

  return data;
}


// REQUEST CREATION

export async function createRequest(token, requestData) {
  const response = await fetch(`${API_BASE_URL}/requests/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(requestData),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Could not submit request");
  }

  return data;
}


// REQUEST LISTS

export async function getMyRequests(token) {
  const response = await fetch(`${API_BASE_URL}/requests/mine`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Could not load requests");
  }

  return data;
}

export async function getAllRequests(token) {
  const response = await fetch(`${API_BASE_URL}/requests/`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Could not load requests");
  }

  return data;
}


// USER MANAGEMENT

export async function getAllUsers(token) {
  const response = await fetch(`${API_BASE_URL}/admin/users`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Could not load users");
  }

  return data;
}


// APPROVAL ASSIGNMENT

export async function assignApprovalSteps(token, requestId, approverIds) {
  const approvalSteps = approverIds.map((id) => ({
    approver_id: Number(id),
  }));

  const response = await fetch(
    `${API_BASE_URL}/requests/${requestId}/approvals`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(approvalSteps),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Could not assign approval steps");
  }

  return data;
}


// APPROVAL HISTORY

export async function getApprovalHistory(token, requestId) {
  const response = await fetch(
    `${API_BASE_URL}/requests/${requestId}/approvals`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Could not load approval history");
  }

  return data;
}


// AUDIT HISTORY

export async function getRequestAuditHistory(token, requestId) {
  const response = await fetch(
    `${API_BASE_URL}/requests/${requestId}/audit`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Could not load request audit history");
  }

  return data;
}


// APPROVAL DECISIONS

export async function submitApprovalDecision(
  token,
  requestId,
  decision,
  comments = ""
) {
  const response = await fetch(
    `${API_BASE_URL}/requests/${requestId}/approvals/decision`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        decision,
        comments,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Could not submit approval decision");
  }

  return data;
}


// PENDING APPROVALS

export async function getMyApprovals(token) {
  const response = await fetch(`${API_BASE_URL}/requests/my-approvals`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Could not load pending approvals");
  }

  return data;
}


// REQUEST WITHDRAWAL

export async function cancelRequest(token, requestId) {
  const response = await fetch(
    `${API_BASE_URL}/requests/${requestId}/cancel`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Unable to withdraw request");
  }

  return data;
}
