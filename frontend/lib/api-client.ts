import { getSession } from "next-auth/react";

const BASE_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "/backend-proxy";

export interface DashboardData {
  stats: {
    jobMatches: number;
    applicationsSent: number;
    interviews: number;
    offers: number;
  };
  matches: {
    total: number;
    applied: number;
    saved: number;
  };
  applications: {
    total: number;
    submitted: number;
    interviews: number;
    offers: number;
  };
  profile: {
    completionScore: number;
  };
  interviews: Array<{
    id: string;
    title: string;
    company: string;
    scheduledAt: string;
    type: string;
    status: string;
    location: string;
  }>;
  jobMatchesList: Array<{
    id: string;
    title: string;
    company: string;
    location: string;
    salary: string;
    match: number;
    posted: string;
    status: string;
  }>;
  applicationsList: Array<{
    id: string;
    job: string;
    status: string;
    date: string;
    stage: string;
  }>;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface CurrentUser {
  _id?: string;
  id?: string;
  name?: string;
  email?: string;
  profile?: {
    phone?: string;
    bio?: string;
    location?: {
      city?: string;
      state?: string;
      country?: string;
    };
    skills?: Array<{
      name: string;
      proficiency?: "Beginner" | "Intermediate" | "Advanced" | "Expert";
      yearsOfExperience?: number;
    }>;
  };
  preferences?: {
    jobTypes?: string[];
    workArrangements?: string[];
    desiredLocations?: Array<{
      city?: string;
      state?: string;
      country?: string;
      radius?: number;
    }>;
    salaryRange?: {
      min?: number;
      max?: number;
      currency?: string;
    };
  };
  settings?: {
    emailNotifications?: boolean;
    smsNotifications?: boolean;
    autoApplyEnabled?: boolean;
    profileVisibility?: "Public" | "Private";
  };
}

export interface JobListItem {
  _id: string;
  title: string;
  company?: {
    name?: string;
  };
  location?: {
    city?: string;
    state?: string;
    country?: string;
    isRemote?: boolean;
    workArrangement?: "Remote" | "Hybrid" | "On-site";
    coordinates?: {
      latitude?: number;
      longitude?: number;
    };
  };
  locationDetails?: {
    city: string;
    state: string;
    country: string;
    label: string;
    coordinates: {
      latitude: number;
      longitude: number;
    } | null;
    isRemote: boolean;
    workArrangement: string;
  };
  jobType?: string;
  salary?: {
    min?: number;
    max?: number;
    currency?: string;
    period?: string;
  };
  postedDate?: string;
  requiredSkills?: Array<{
    name?: string;
  }>;
}

export interface JobDetailedJD {
  companyName: string;
  companyLogo: string;
  companyWebsite: string;
  backToOpeningsLabel: string;
  title: string;
  subtitle: string;
  roleTitle: string;
  experienceRange: string;
  experienceDetails: string[];
  locationText: string;
  responsibilities: string[];
  specifications: string[];
  aboutCompany: string;
  aboutHighlights: string[];
  shareText: string;
  poweredBy: string;
}

export interface JobDetailsItem extends JobListItem {
  detailedJD: JobDetailedJD;
}

export interface JobsQueryMetadata {
  generatedAt: string;
  appliedFilters: {
    search: string;
    location: string;
    isRemote: boolean;
  };
  stats: {
    remoteCount: number;
    nonRemoteCount: number;
  };
  topLocations: Array<{
    name: string;
    count: number;
  }>;
  jobTypeDistribution: Array<{
    type: string;
    count: number;
  }>;
  locationCoverage?: {
    withCoordinates: number;
    withoutCoordinates: number;
  };
}

export interface JobsMapPoint {
  location: {
    city: string;
    state: string;
    country: string;
    label: string;
    coordinates: {
      latitude: number;
      longitude: number;
    };
  };
  totalJobs: number;
  jobs: Array<{
    id: string;
    title: string;
    companyName: string;
    jobType: string;
    isRemote: boolean;
    workArrangement?: string;
    postedDate: string | null;
    applicationUrl: string;
  }>;
}

export interface JobsMapDataResponse {
  data: JobsMapPoint[];
  meta: {
    generatedAt: string;
    totalMarkers: number;
    totalJobs: number;
    appliedFilters: {
      search: string;
      location: string;
      isRemote: boolean;
    };
    bounds: {
      minLatitude: number | null;
      maxLatitude: number | null;
      minLongitude: number | null;
      maxLongitude: number | null;
    };
  };
}

export interface JobsPageResponse {
  data: JobListItem[];
  meta: {
    total: number;
    page: number;
    totalPages: number;
    metadata?: JobsQueryMetadata;
  };
}

export interface ResumeListItem {
  _id: string;
  title: string;
  createdAt?: string;
  updatedAt?: string;
  isDefault?: boolean;
  fileInfo?: {
    filename?: string;
    originalName?: string;
    filePath?: string;
    fileSize?: number;
    mimeType?: string;
  };
  extractedData?: {
    keywords?: string[];
  };
  stats?: {
    timesUsed?: number;
    successRate?: number;
  };
}

interface PaginatedApiResponse<T> extends ApiResponse<T> {
  meta?: {
    total?: number;
    page?: number;
    totalPages?: number;
  };
}

let _tokenPromise: Promise<string | null> | null = null;
let _tokenCacheExpiry = 0;

async function getAuthToken(): Promise<string | null> {
  const now = Date.now();
  if (_tokenPromise && now < _tokenCacheExpiry) return _tokenPromise;

  _tokenPromise = getSession().then((s) => (s?.user as any)?.token || null);
  _tokenCacheExpiry = now + 30_000; // cache for 30s
  return _tokenPromise;
}

export function invalidateTokenCache() {
  _tokenPromise = null;
  _tokenCacheExpiry = 0;
}

async function authenticatedFetch(path: string, init?: RequestInit) {
  const token = await getAuthToken();

  if (!token) {
    throw new Error("No backend auth token found. Please sign out and sign in again.");
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(init?.headers || {}),
    },
  });

  return response;
}

let _dashboardCache: { data: DashboardData; expiry: number } | null = null;

export async function fetchDashboard(): Promise<DashboardData> {
  const now = Date.now();
  if (_dashboardCache && now < _dashboardCache.expiry) {
    return _dashboardCache.data;
  }

  const response = await authenticatedFetch("/api/v1/dashboard", {
    method: "GET",
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch dashboard: ${response.statusText}`);
  }

  const result: ApiResponse<DashboardData> = await response.json();

  if (!result.success) {
    throw new Error(result.message || "Failed to load dashboard");
  }

  _dashboardCache = { data: result.data, expiry: Date.now() + 60_000 };
  return result.data;
}

export function invalidateDashboardCache() {
  _dashboardCache = null;
}

let _currentUserCache: { data: CurrentUser; expiry: number } | null = null;

export async function fetchCurrentUser(): Promise<CurrentUser> {
  const now = Date.now();
  if (_currentUserCache && now < _currentUserCache.expiry) {
    return _currentUserCache.data;
  }

  const response = await authenticatedFetch("/api/v1/users/me", {
    method: "GET",
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch user profile: ${response.statusText}`);
  }

  const result: ApiResponse<CurrentUser> = await response.json();

  if (!result.success) {
    throw new Error(result.message || "Failed to load user profile");
  }

  _currentUserCache = { data: result.data, expiry: now + 60_000 }; // 60s
  return result.data;
}

export function invalidateCurrentUserCache() {
  _currentUserCache = null;
}

export async function updateCurrentUser(
  payload: Partial<CurrentUser>,
): Promise<CurrentUser> {
  const response = await authenticatedFetch("/api/v1/users/me", {
    method: "PUT",
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Failed to update user profile: ${response.statusText}`);
  }

  const result: ApiResponse<CurrentUser> = await response.json();

  if (!result.success) {
    throw new Error(result.message || "Failed to update user profile");
  }

  _currentUserCache = { data: result.data, expiry: Date.now() + 60_000 };
  return result.data;
}

export async function fetchJobs(params?: {
  search?: string;
  location?: string;
  page?: number;
  limit?: number;
}): Promise<JobListItem[]> {
  const result = await fetchJobsPaginated(params);
  return result.data;
}

const _jobDetailsCache = new Map<string, { data: JobDetailsItem; expiry: number }>();

export async function fetchJobById(id: string): Promise<JobDetailsItem> {
  const now = Date.now();
  const cached = _jobDetailsCache.get(id);
  if (cached && now < cached.expiry) return cached.data;

  const response = await fetch(`${BASE_URL}/api/v1/jobs/${id}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    }, 
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch job details: ${response.statusText}`);
  }

  const result: ApiResponse<JobDetailsItem> = await response.json();

  if (!result.success) {
    throw new Error(result.message || "Failed to load job details");
  }

  _jobDetailsCache.set(id, { data: result.data, expiry: Date.now() + 300_000 });
  return result.data;
}

export function invalidateJobDetailsCache(id?: string) {
  if (id) _jobDetailsCache.delete(id);
  else _jobDetailsCache.clear();
}

export async function fetchJobsPaginated(params?: {
  search?: string;
  location?: string;
  page?: number;
  limit?: number;
  isRemote?: boolean;
}): Promise<JobsPageResponse> {
  const query = new URLSearchParams();

  if (params?.search) query.set("search", params.search);
  if (params?.location) query.set("location", params.location);
  if (params?.page) query.set("page", String(params.page));
  if (params?.limit) query.set("limit", String(params.limit));
  if (typeof params?.isRemote === "boolean") {
    query.set("isRemote", String(params.isRemote));
  }

  const path = query.toString()
    ? `/api/v1/jobs?${query.toString()}`
    : "/api/v1/jobs";

  const response = await fetch(`${BASE_URL}${path}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch jobs: ${response.statusText}`);
  }

  const result: PaginatedApiResponse<JobListItem[]> = await response.json();

  if (!result.success) {
    throw new Error(result.message || "Failed to load jobs");
  }

  return {
    data: result.data || [],
    meta: {
      total: result.meta?.total ?? 0,
      page: result.meta?.page ?? params?.page ?? 1,
      totalPages: result.meta?.totalPages ?? 1,
      metadata: (result.meta as JobsPageResponse["meta"] | undefined)
        ?.metadata,
    },
  };
}

export async function fetchJobsMapData(params?: {
  search?: string;
  location?: string;
  isRemote?: boolean;
}): Promise<JobsMapDataResponse> {
  const query = new URLSearchParams();

  if (params?.search) query.set("search", params.search);
  if (params?.location) query.set("location", params.location);
  if (typeof params?.isRemote === "boolean") {
    query.set("isRemote", String(params.isRemote));
  }

  const path = query.toString()
    ? `/api/v1/jobs/map?${query.toString()}`
    : "/api/v1/jobs/map";

  const response = await fetch(`${BASE_URL}${path}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch map jobs: ${response.statusText}`);
  }

  const result: ApiResponse<JobsMapPoint[]> & { meta?: JobsMapDataResponse["meta"] } =
    await response.json();

  if (!result.success) {
    throw new Error(result.message || "Failed to load map jobs");
  }

  return {
    data: result.data || [],
    meta: {
      generatedAt: result.meta?.generatedAt || new Date().toISOString(),
      totalMarkers: result.meta?.totalMarkers ?? 0,
      totalJobs: result.meta?.totalJobs ?? 0,
      appliedFilters: {
        search: result.meta?.appliedFilters?.search || "",
        location: result.meta?.appliedFilters?.location || "",
        isRemote: Boolean(result.meta?.appliedFilters?.isRemote),
      },
      bounds: {
        minLatitude: result.meta?.bounds?.minLatitude ?? null,
        maxLatitude: result.meta?.bounds?.maxLatitude ?? null,
        minLongitude: result.meta?.bounds?.minLongitude ?? null,
        maxLongitude: result.meta?.bounds?.maxLongitude ?? null,
      },
    },
  };
}

let _resumesCache: { data: ResumeListItem[]; expiry: number } | null = null;

export async function fetchResumes(): Promise<ResumeListItem[]> {
  const now = Date.now();
  if (_resumesCache && now < _resumesCache.expiry) {
    return _resumesCache.data;
  }

  const response = await authenticatedFetch("/api/v1/resumes", {
    method: "GET",
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch resumes: ${response.statusText}`);
  }

  const result: PaginatedApiResponse<ResumeListItem[]> = await response.json();

  if (!result.success) {
    throw new Error(result.message || "Failed to load resumes");
  }

  _resumesCache = { data: result.data || [], expiry: Date.now() + 60_000 };
  return result.data || [];
}

export function invalidateResumesCache() {
  _resumesCache = null;
}

export interface AutoApplyResult {
  jobId: string;
  enqueuedAt: string;
}

export async function autoApplyToJob(
  jobId: string,
): Promise<AutoApplyResult> {
  const session = await getSession();
  const user = session?.user as
    | { token?: string; id?: string }
    | undefined;

  if (!user?.token || !user?.id) {
    throw new Error("Session expired. Please sign in again.");
  }

  const response = await fetch(`${BASE_URL}/api/v1/jobs/auto-apply`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${user.token}`,
    },
    body: JSON.stringify({
      candidateId: user.id,
      jobId,
      resumeUrl: "auto-generated",
    }),
  });

  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new Error(result?.message || "Failed to queue application");
  }

  invalidateDashboardCache();
  return result.data as AutoApplyResult;
}


export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const response = await authenticatedFetch("/api/v1/users/me/password", {
    method: "PUT",
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new Error(result?.message || "Failed to update password");
  }
}

export async function uploadResume(
  title: string,
  file: File,
): Promise<ResumeListItem> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error("Session expired. Please sign in again.");
  }

  const form = new FormData();
  form.append("title", title);
  form.append("resume", file);

  const response = await fetch(`${BASE_URL}/api/v1/resumes`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new Error(result?.message || "Failed to upload resume");
  }

  invalidateResumesCache();
  return result.data as ResumeListItem;
}

export async function deleteResumeById(id: string): Promise<void> {
  const response = await authenticatedFetch(`/api/v1/resumes/${id}`, {
    method: "DELETE",
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new Error(result?.message || "Failed to delete resume");
  }
  invalidateResumesCache();
}

export async function downloadResumeFile(
  id: string,
  filename?: string,
): Promise<void> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error("Session expired. Please sign in again.");
  }

  const response = await fetch(`${BASE_URL}/api/v1/resumes/${id}/download`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new Error("Failed to download resume file");
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename || "resume.pdf";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}


export async function openResumeFile(id: string): Promise<void> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error("Session expired. Please sign in again.");
  }

  const response = await fetch(`${BASE_URL}/api/v1/resumes/${id}/download`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new Error("Failed to open resume file");
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener,noreferrer");
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
