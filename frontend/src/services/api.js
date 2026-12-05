import axios from "axios";

const baseURL = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL.replace(/\/$/, "")}/api`
  : "/api";

export const api = axios.create({
  baseURL,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json"
  }
});

// Interceptor to attach JWT token
api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("aegis_access_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Interceptor for 401 handling - redirect only if on protected route (never reload on / or /login)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("aegis_access_token");
      const isStaleDemoToken = status === 403 && token?.startsWith("demo_jwt_");
      if (status === 401 || isStaleDemoToken) {
        localStorage.removeItem("aegis_access_token");
        const currentPath = window.location.pathname;
        if (currentPath !== "/" && !currentPath.startsWith("/login")) {
          window.location.href = "/login";
        }
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: (credentials) => api.post("/auth/login", credentials),
  getMe: () => api.get("/auth/me"),
  refreshToken: () => api.post("/auth/refresh"),
  logout: () => api.post("/auth/logout")
};

export const customerApi = {
  getCustomers: (params) => api.get("/customers", { params }),
  getCustomer360: (id, params) => api.get(`/customers/${id}`, { params }),
  predictLive: (id, payload) => api.post(`/customers/${id}/predict`, payload),
  getAiSummary: (id) => api.get(`/customers/${id}/ai-summary`)
};

export const analyticsApi = {
  getDashboard: (params) => api.get("/analytics/dashboard", { params }),
  getRisk: (params) => api.get("/analytics/risk", { params }),
  getChurn: (params) => api.get("/analytics/churn", { params }),
  getSegments: () => api.get("/analytics/segments"),
  getExecutiveBrief: (params) => api.get("/analytics/executive-brief", { params }),
  getAvailableModels: () => api.get("/analytics/models"),
  getNational: (params) => api.get("/analytics/national", { params }),
  getState: (stateId, params) => api.get(`/analytics/state/${stateId}`, { params }),
  getBranch: (branchId, params) => api.get(`/analytics/branch/${branchId}`, { params })
};

export const organizationApi = {
  getHierarchy: () => api.get("/organization/hierarchy"),
  getStates: () => api.get("/organization/states"),
  getState: (stateId) => api.get(`/organization/states/${stateId}`),
  getBranches: (params) => api.get("/organization/branches", { params }),
  getBranch: (branchId) => api.get(`/organization/branches/${branchId}`)
};

export const recommendationApi = {
  getRecommendations: () => api.get("/recommendations")
};

export const simulatorApi = {
  simulate: (payload) => api.post("/simulator/simulate", payload)
};

export const reportApi = {
  getSummary: () => api.get("/reports/summary"),
  getCsvExportUrl: () => `${baseURL}/reports/export/csv`
};

export const adminApi = {
  getUsers: () => api.get("/admin/users"),
  createUser: (userData) => api.post("/admin/users", userData),
  getAuditLogs: () => api.get("/admin/audit"),
  getModelMonitoring: () => api.get("/admin/models"),
  uploadDataset: (formData) =>
    api.post("/admin/upload-dataset", formData, {
      headers: { "Content-Type": "multipart/form-data" }
    })
};

export default api;
