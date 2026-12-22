/* =========================================================
   GAEL TECH API
   VERSION: 14.0
   PART 1/5
   CONFIGURATION, SECURITY AND FIREBASE CORE
   ========================================================= */

const CONFIG = {
  VERSION: "14.0",
  SERVICE: "GAEL TECH API",

  PROJECT_ID: "gael-tech",

  ADMIN_EMAIL: "gaelmpango080@gmail.com",

  ALLOWED_ORIGINS: [
    "https://gaelpro1.github.io"
  ],

  REGISTRATION_FEE: 5000,
  MIN_WITHDRAWAL: 10000,

  TASK_REWARD: 50,
  DAILY_TASK_LIMIT: 3,

  REFERRAL_COMMISSIONS: {
    1: 1500,
    2: 750,
    3: 300
  },

  COLLECTIONS: {
    USERS: "users",
    REFERRALS: "referrals",
    REFERRAL_CODES: "referralCodes",
    COMMISSIONS: "referralCommissions",
    REGISTRATION_PAYMENTS: "registrationPayments",
    DEPOSITS: "payments",
    WITHDRAWALS: "withdrawals",
    TASKS: "tasks",
    SUBMISSIONS: "taskSubmissions",
    LEDGER: "transactions",
    NOTIFICATIONS: "notifications",
    ADMIN_LOGS: "adminLogs"
  }
};

/* =========================================================
   RESPONSE HELPERS
   ========================================================= */

function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

function success(data = {}, status = 200) {
  return jsonResponse({
    success: true,
    ...data
  }, status);
}

function failure(message, status = 400, details = undefined) {
  const result = {
    success: false,
    error: message
  };

  if (details !== undefined) {
    result.details = details;
  }

  return jsonResponse(result, status);
}

function nowISO() {
  return new Date().toISOString();
}

function safeString(value, max = 500) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function safeNumber(value, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const number = Number(value);

  if (!Number.isFinite(number)) return min;

  return Math.min(max, Math.max(min, Math.floor(number)));
}

function safeId(value) {
  const id = safeString(String(value || ""), 150);

  if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
    throw new Error("Invalid document ID.");
  }

  return id;
}

function normalizeEmail(value) {
  return safeString(value, 254).toLowerCase();
}

function normalizePhone(value) {
  return safeString(value, 30).replace(/[^\d+]/g, "");
}

function randomId() {
  return crypto.randomUUID().replace(/-/g, "");
}

function getDayKey() {
  return new Date().toISOString().slice(0, 10);
}

/* =========================================================
   CORS
   ========================================================= */

function corsHeaders(origin) {
  const allowed = CONFIG.ALLOWED_ORIGINS.includes(origin);

  return {
    "Access-Control-Allow-Origin": allowed ? origin : "null",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
    "Access-Control-Allow-Headers":
      "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function withCors(response, origin) {
  const headers = new Headers(response.headers);

  for (const [key, value] of Object.entries(corsHeaders(origin))) {
    headers.set(key, value);
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

/* =========================================================
   BASE64URL HELPERS
   ========================================================= */

function base64UrlDecode(value) {
  const normalized = value
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const padded = normalized.padEnd(
    Math.ceil(normalized.length / 4) * 4,
    "="
  );

  return Uint8Array.from(
    atob(padded),
    character => character.charCodeAt(0)
  );
}

function base64UrlEncode(bytes) {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function decodeJsonBase64Url(value) {
  const bytes = base64UrlDecode(value);
  const text = new TextDecoder().decode(bytes);

  return JSON.parse(text);
}

/* =========================================================
   FIREBASE CONFIGURATION
   ========================================================= */

function getServiceAccount(env) {
  if (!env.FIREBASE_SERVICE_ACCOUNT) {
    throw new Error(
      "Missing FIREBASE_SERVICE_ACCOUNT Cloudflare secret."
    );
  }

  let account;

  try {
    account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
  } catch {
    throw new Error(
      "FIREBASE_SERVICE_ACCOUNT is not valid JSON."
    );
  }

  if (
    !account.client_email ||
    !account.private_key ||
    !account.project_id
  ) {
    throw new Error(
      "Firebase service account configuration is incomplete."
    );
  }

  if (account.project_id !== CONFIG.PROJECT_ID) {
    throw new Error(
      "Firebase service account project ID mismatch."
    );
  }

  return account;
}

/* =========================================================
   GOOGLE SERVICE ACCOUNT ACCESS TOKEN
   ========================================================= */

let googleTokenCache = {
  token: null,
  expiresAt: 0
};

let serviceAccountKeyCache = null;

async function getServiceAccountKey(env) {
  if (serviceAccountKeyCache) {
    return serviceAccountKeyCache;
  }

  const account = getServiceAccount(env);

  const pem = account.private_key
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");

  const keyBytes = Uint8Array.from(
    atob(pem),
    character => character.charCodeAt(0)
  );

  serviceAccountKeyCache = await crypto.subtle.importKey(
    "pkcs8",
    keyBytes,
    {
      name: "RSASSA-PKCS1-v1_5",
      hash: "SHA-256"
    },
    false,
    ["sign"]
  );

  return serviceAccountKeyCache;
}

async function createGoogleAccessToken(env) {
  if (
    googleTokenCache.token &&
    Date.now() < googleTokenCache.expiresAt - 60000
  ) {
    return googleTokenCache.token;
  }

  const account = getServiceAccount(env);
  const privateKey = await getServiceAccountKey(env);

  const issuedAt = Math.floor(Date.now() / 1000);

  const header = {
    alg: "RS256",
    typ: "JWT"
  };

  const claims = {
    iss: account.client_email,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token",
    iat: issuedAt,
    exp: issuedAt + 3600
  };

  const unsigned =
    base64UrlEncode(
      new TextEncoder().encode(JSON.stringify(header))
    ) +
    "." +
    base64UrlEncode(
      new TextEncoder().encode(JSON.stringify(claims))
    );

  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(unsigned)
  );

  const assertion =
    unsigned + "." + base64UrlEncode(new Uint8Array(signature));

  const response = await fetch(
    "https://oauth2.googleapis.com/token",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({
        grant_type:
          "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion
      })
    }
  );

  const result = await response.json();

  if (!response.ok || !result.access_token) {
    throw new Error(
      "Google access token error: " +
      (result.error_description || result.error || "Unknown error")
    );
  }

  googleTokenCache = {
    token: result.access_token,
    expiresAt: Date.now() + result.expires_in * 1000
  };

  return googleTokenCache.token;
}

/* =========================================================
   FIREBASE PUBLIC SIGNING KEYS
   ========================================================= */

let firebaseKeysCache = null;
let firebaseKeysExpiresAt = 0;

async function getFirebasePublicKeys() {
  if (
    firebaseKeysCache &&
    Date.now() < firebaseKeysExpiresAt
  ) {
    return firebaseKeysCache;
  }

  const response = await fetch(
    "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com"
  );

  if (!response.ok) {
    throw new Error("Unable to retrieve Firebase public keys.");
  }

  firebaseKeysCache = await response.json();

  const cacheControl = response.headers.get("Cache-Control") || "";
  const match = cacheControl.match(/max-age=(\d+)/);

  const maxAge = match
    ? Number(match[1])
    : 3600;

  firebaseKeysExpiresAt = Date.now() + maxAge * 1000;

  return firebaseKeysCache;
}

/* =========================================================
   FIREBASE ID TOKEN VERIFICATION
   Email verification is NOT required.
   ========================================================= */

async function verifyFirebaseToken(token) {
  if (!token || typeof token !== "string") {
    throw new Error("Missing Firebase authentication token.");
  }

  const parts = token.split(".");

  if (parts.length !== 3) {
    throw new Error("Invalid Firebase token format.");
  }

  const header = decodeJsonBase64Url(parts[0]);
  const payload = decodeJsonBase64Url(parts[1]);

  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("Unsupported Firebase token signature.");
  }

  const keys = await getFirebasePublicKeys();
  const certificate = keys[header.kid];

  if (!certificate) {
    throw new Error("Firebase signing key not recognized.");
  }

  const pem = certificate
    .replace(/-----BEGIN CERTIFICATE-----/g, "")
    .replace(/-----END CERTIFICATE-----/g, "")
    .replace(/\s/g, "");

  const certificateBytes = Uint8Array.from(
    atob(pem),
    character => character.charCodeAt(0)
  );

  const cryptoKey = await crypto.subtle.importKey(
    "spki",
    await extractPublicKeyFromCertificate(certificateBytes),
    {
      name: "RSASSA-PKCS1-v1_5",
      hash: "SHA-256"
    },
    false,
    ["verify"]
  );

  const signedData = new TextEncoder().encode(
    parts[0] + "." + parts[1]
  );

  const signature = base64UrlDecode(parts[2]);

  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    signature,
    signedData
  );

  if (!valid) {
    throw new Error("Firebase token signature is invalid.");
  }

  const now = Math.floor(Date.now() / 1000);

  if (
    payload.aud !== CONFIG.PROJECT_ID ||
    payload.iss !==
      `https://securetoken.google.com/${CONFIG.PROJECT_ID}` ||
    !payload.sub ||
    payload.sub !== payload.user_id && payload.user_id ||
    !payload.exp ||
    payload.exp <= now ||
    !payload.iat ||
    payload.iat > now + 300
  ) {
    throw new Error("Firebase token claims are invalid or expired.");
  }

  return {
    uid: payload.sub,
    email: normalizeEmail(payload.email || ""),
    emailVerified: payload.email_verified === true,
    name: safeString(payload.name || "", 150),
    phone: normalizePhone(payload.phone_number || ""),
    claims: payload
  };
}

/* =========================================================
   CERTIFICATE PUBLIC KEY EXTRACTION
   ========================================================= */

async function extractPublicKeyFromCertificate(certificateBytes) {
  const certificate = await crypto.subtle.importKey(
    "spki",
    certificateBytes,
    {
      name: "RSASSA-PKCS1-v1_5",
      hash: "SHA-256"
    },
    false,
    ["verify"]
  ).catch(() => null);

  if (certificate) {
    return certificateBytes;
  }

  throw new Error(
    "Unable to import Firebase certificate public key."
  );
}

/* =========================================================
   END OF PART 1
   Continue directly with PART 2.
   ========================================================= *//* =========================================================
   GAEL TECH API
   VERSION: 14.0
   PART 2/5
   FIRESTORE DATABASE AND AUTHENTICATION
   ========================================================= */

/* =========================================================
   FIREBASE TOKEN AUTHENTICATION
   Replaces the verification function from Part 1.
   Email verification is NOT required.
   ========================================================= */

async function verifyFirebaseToken(token, env) {
  if (!token || typeof token !== "string") {
    throw new Error("Authentication token is required.");
  }

  if (!env.FIREBASE_WEB_API_KEY) {
    throw new Error("Missing FIREBASE_WEB_API_KEY secret.");
  }

  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(env.FIREBASE_WEB_API_KEY)}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        idToken: token
      })
    }
  );

  const result = await response.json();

  if (!response.ok || !Array.isArray(result.users) || !result.users.length) {
    throw new Error("Invalid or expired Firebase authentication token.");
  }

  const user = result.users[0];

  if (user.localId === undefined || user.localId === null) {
    throw new Error("Firebase user identity is missing.");
  }

  if (user.disabled === true) {
    throw new Error("This account has been disabled.");
  }

  return {
    uid: user.localId,
    email: normalizeEmail(user.email || ""),
    emailVerified: user.emailVerified === true,
    name: safeString(user.displayName || "", 150),
    phone: normalizePhone(user.phoneNumber || ""),
    claims: user
  };
}

/* =========================================================
   FIRESTORE BASE URL
   ========================================================= */

function firestoreBaseUrl() {
  return (
    "https://firestore.googleapis.com/v1/projects/" +
    CONFIG.PROJECT_ID +
    "/databases/(default)/documents"
  );
}

/* =========================================================
   FIRESTORE VALUE ENCODING
   ========================================================= */

function encodeFirestoreValue(value) {
  if (value === null || value === undefined) {
    return { nullValue: null };
  }

  if (typeof value === "boolean") {
    return { booleanValue: value };
  }

  if (typeof value === "string") {
    return { stringValue: value };
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("Invalid numeric Firestore value.");
    }

    if (Number.isInteger(value)) {
      return { integerValue: String(value) };
    }

    return { doubleValue: value };
  }

  if (Array.isArray(value)) {
    return {
      arrayValue: {
        values: value.map(encodeFirestoreValue)
      }
    };
  }

  if (typeof value === "object") {
    return {
      mapValue: {
        fields: encodeFirestoreFields(value)
      }
    };
  }

  throw new Error("Unsupported Firestore value.");
}

function encodeFirestoreFields(data) {
  const fields = {};

  for (const [key, value] of Object.entries(data || {})) {
    if (value === undefined) continue;

    fields[key] = encodeFirestoreValue(value);
  }

  return fields;
}

/* =========================================================
   FIRESTORE VALUE DECODING
   ========================================================= */

function decodeFirestoreValue(value) {
  if (!value || typeof value !== "object") {
    return null;
  }

  if ("nullValue" in value) return null;
  if ("stringValue" in value) return value.stringValue;
  if ("booleanValue" in value) return value.booleanValue;

  if ("integerValue" in value) {
    return Number(value.integerValue);
  }

  if ("doubleValue" in value) {
    return Number(value.doubleValue);
  }

  if ("timestampValue" in value) {
    return value.timestampValue;
  }

  if ("referenceValue" in value) {
    return value.referenceValue;
  }

  if ("arrayValue" in value) {
    return (value.arrayValue.values || [])
      .map(decodeFirestoreValue);
  }

  if ("mapValue" in value) {
    return decodeFirestoreFields(
      value.mapValue.fields || {}
    );
  }

  return null;
}

function decodeFirestoreFields(fields) {
  const result = {};

  for (const [key, value] of Object.entries(fields || {})) {
    result[key] = decodeFirestoreValue(value);
  }

  return result;
}

/* =========================================================
   FIRESTORE AUTHENTICATED REQUEST
   ========================================================= */

async function firestoreRequest(env, path, options = {}) {
  const accessToken = await createGoogleAccessToken(env);

  const response = await fetch(
    `${firestoreBaseUrl()}${path}`,
    {
      ...options,
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    }
  );

  const text = await response.text();

  let result = {};

  if (text) {
    try {
      result = JSON.parse(text);
    } catch {
      throw new Error("Invalid response received from Firestore.");
    }
  }

  if (!response.ok) {
    const message =
      result.error?.message ||
      `Firestore request failed (${response.status}).`;

    const error = new Error(message);
    error.status = response.status;
    error.firestoreError = result.error || null;

    throw error;
  }

  return result;
}

/* =========================================================
   DOCUMENT PATH VALIDATION
   ========================================================= */

function documentPath(collection, id) {
  const safeCollection = safeId(collection);
  const safeDocumentId = safeId(id);

  return `/${safeCollection}/${safeDocumentId}`;
}

/* =========================================================
   GET FIRESTORE DOCUMENT
   ========================================================= */

async function getDocument(env, collection, id) {
  const path = documentPath(collection, id);

  try {
    const result = await firestoreRequest(
      env,
      path,
      { method: "GET" }
    );

    return {
      id,
      exists: true,
      data: decodeFirestoreFields(result.fields || {}),
      updateTime: result.updateTime || null,
      createTime: result.createTime || null
    };
  } catch (error) {
    if (error.status === 404) {
      return {
        id,
        exists: false,
        data: null,
        updateTime: null
      };
    }

    throw error;
  }
}

/* =========================================================
   CREATE DOCUMENT
   Uses Firestore create precondition.
   ========================================================= */

async function createDocument(env, collection, id, data) {
  const path = documentPath(collection, id);

  const result = await firestoreRequest(
    env,
    path,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        fields: encodeFirestoreFields(data),
        currentDocument: {
          exists: false
        }
      })
    }
  );

  return {
    id,
    data,
    updateTime: result.updateTime || null
  };
}

/* =========================================================
   UPDATE DOCUMENT
   ========================================================= */

async function updateDocument(
  env,
  collection,
  id,
  data,
  updateTime = null
) {
  const path = documentPath(collection, id);

  const body = {
    fields: encodeFirestoreFields(data)
  };

  if (updateTime) {
    body.currentDocument = {
      updateTime
    };
  }

  const result = await firestoreRequest(
    env,
    path,
    {
      method: "PATCH",
      body: JSON.stringify(body)
    }
  );

  return {
    id,
    data,
    updateTime: result.updateTime || null
  };
}

/* =========================================================
   DELETE DOCUMENT
   ========================================================= */

async function deleteDocument(
  env,
  collection,
  id,
  updateTime = null
) {
  const path = documentPath(collection, id);

  const query = updateTime
    ? `?currentDocument.updateTime=${encodeURIComponent(updateTime)}`
    : "";

  return firestoreRequest(
    env,
    `${path}${query}`,
    {
      method: "DELETE"
    }
  );
}

/* =========================================================
   LIST FIRESTORE DOCUMENTS
   ========================================================= */

async function listDocuments(
  env,
  collection,
  pageSize = 100,
  pageToken = null
) {
  const safeCollection = safeId(collection);

  const size = safeNumber(pageSize, 1, 1000);

  const params = new URLSearchParams({
    pageSize: String(size)
  });

  if (pageToken) {
    params.set("pageToken", pageToken);
  }

  const result = await firestoreRequest(
    env,
    `/${safeCollection}?${params.toString()}`,
    {
      method: "GET"
    }
  );

  const documents = (result.documents || []).map(document => {
    const parts = document.name.split("/");
    const id = parts[parts.length - 1];

    return {
      id,
      data: decodeFirestoreFields(document.fields || {}),
      updateTime: document.updateTime || null,
      createTime: document.createTime || null
    };
  });

  return {
    documents,
    nextPageToken: result.nextPageToken || null
  };
}

/* =========================================================
   LIST ALL DOCUMENTS WITH PAGINATION
   ========================================================= */

async function listAllDocuments(
  env,
  collection,
  maximum = 5000
) {
  const documents = [];

  let pageToken = null;

  do {
    const remaining = maximum - documents.length;

    if (remaining <= 0) break;

    const result = await listDocuments(
      env,
      collection,
      Math.min(remaining, 1000),
      pageToken
    );

    documents.push(...result.documents);

    pageToken = result.nextPageToken;
  } while (pageToken);

  return documents;
}

/* =========================================================
   ATOMIC FIRESTORE COMMIT
   Use updateTime and exists:false preconditions.
   ========================================================= */

async function firestoreCommit(env, writes) {
  if (!Array.isArray(writes) || writes.length === 0) {
    throw new Error("Firestore commit requires at least one write.");
  }

  if (writes.length > 500) {
    throw new Error("Firestore commit exceeds the write limit.");
  }

  const formattedWrites = writes.map(write => {
    const path = documentPath(
      write.collection,
      write.id
    );

    const fullName =
      `projects/${CONFIG.PROJECT_ID}/databases/(default)/documents` +
      path;

    if (write.type === "delete") {
      const formatted = {
        delete: fullName
      };

      if (write.updateTime) {
        formatted.currentDocument = {
          updateTime: write.updateTime
        };
      }

      return formatted;
    }

    const formatted = {
      update: {
        name: fullName,
        fields: encodeFirestoreFields(write.data || {})
      }
    };

    if (write.type === "create") {
      formatted.currentDocument = {
        exists: false
      };
    } else if (write.updateTime) {
      formatted.currentDocument = {
        updateTime: write.updateTime
      };
    }

    return formatted;
  });

  return firestoreRequest(
    env,
    ":commit",
    {
      method: "POST",
      body: JSON.stringify({
        writes: formattedWrites
      })
    }
  );
}

/* =========================================================
   AUTHORIZATION HEADER
   ========================================================= */

function getBearerToken(request) {
  const authorization =
    request.headers.get("Authorization") || "";

  const match = authorization.match(/^Bearer\s+(.+)$/i);

  return match ? match[1].trim() : null;
}

/* =========================================================
   AUTHENTICATED USER
   ========================================================= */

async function authenticateRequest(request, env) {
  const token = getBearerToken(request);

  if (!token) {
    throw new Error("Authorization token is missing.");
  }

  return verifyFirebaseToken(token, env);
}

/* =========================================================
   ADMIN AUTHORIZATION
   ========================================================= */

async function requireAdmin(request, env) {
  const user = await authenticateRequest(request, env);

  if (
    !user.email ||
    user.email !== normalizeEmail(CONFIG.ADMIN_EMAIL)
  ) {
    throw new Error("Administrator access denied.");
  }

  const profile = await getDocument(
    env,
    CONFIG.COLLECTIONS.USERS,
    user.uid
  );

  if (
    profile.exists &&
    profile.data.role &&
    profile.data.role !== "admin"
  ) {
    throw new Error("Administrator role is not authorized.");
  }

  return {
    ...user,
    role: "admin"
  };
}

/* =========================================================
   END OF PART 2
   Continue directly with PART 3.
   ========================================================= *//* =========================================================
   GAEL TECH API
   VERSION: 14.0
   PART 3/5
   MEMBER SYSTEM, REGISTRATION AND REFERRALS
   ========================================================= */

const C = CONFIG.COLLECTIONS;

/* =========================================================
   MEMBER PROFILE
   ========================================================= */

async function getMemberProfile(env, uid) {
  const result = await getDocument(
    env,
    C.USERS,
    uid
  );

  if (!result.exists) {
    throw new Error("Member profile not found.");
  }

  return {
    uid,
    ...result.data
  };
}

/* =========================================================
   MEMBER REGISTRATION
   ========================================================= */

async function registerMember(env, authUser, body) {
  const uid = safeId(authUser.uid);

  const fullName = safeString(
    body.fullName || body.name,
    150
  );

  const email = normalizeEmail(
    body.email || authUser.email
  );

  const phone = normalizePhone(
    body.phone || authUser.phone
  );

  const referralCode = safeString(
    body.referralCode || body.sponsorCode,
    40
  ).toUpperCase();

  if (!fullName || !email || !phone || !referralCode) {
    throw new Error(
      "Full name, email, phone and referral code are required."
    );
  }

  if (!/^\+?\d{8,20}$/.test(phone)) {
    throw new Error("Invalid phone number.");
  }

  const existing = await getDocument(
    env,
    C.USERS,
    uid
  );

  if (existing.exists) {
    throw new Error("This member is already registered.");
  }

  const codeDocument = await getDocument(
    env,
    C.REFERRAL_CODES,
    referralCode
  );

  if (!codeDocument.exists) {
    throw new Error("Invalid referral code.");
  }

  const sponsorUid = safeId(
    codeDocument.data.uid
  );

  if (sponsorUid === uid) {
    throw new Error("You cannot refer yourself.");
  }

  const sponsor = await getDocument(
    env,
    C.USERS,
    sponsorUid
  );

  if (!sponsor.exists) {
    throw new Error("Referral sponsor does not exist.");
  }

  const memberReferralCode = "GT" +
    randomId().slice(0, 10).toUpperCase();

  const timestamp = nowISO();

  const profile = {
    uid,
    fullName,
    name: fullName,
    email,
    phone,

    role: "member",

    referralCode: memberReferralCode,
    sponsorUid,
    sponsorCode: referralCode,

    registrationFee: CONFIG.REGISTRATION_FEE,

    registrationStatus: "pending",
    paymentStatus: "pending",
    accountStatus: "pending",
    status: "pending",

    cashBalance: 0,
    pointsBalance: 0,
    referralBalance: 0,

    totalDeposits: 0,
    totalWithdrawals: 0,

    createdAt: timestamp,
    updatedAt: timestamp
  };

  const referral = {
    uid,
    sponsorUid,
    referralCode,
    memberReferralCode,
    status: "pending",
    commissionsProcessed: false,
    createdAt: timestamp
  };

  await firestoreCommit(env, [
    {
      type: "create",
      collection: C.USERS,
      id: uid,
      data: profile
    },
    {
      type: "create",
      collection: C.REFERRAL_CODES,
      id: memberReferralCode,
      data: {
        uid,
        code: memberReferralCode,
        createdAt: timestamp
      }
    },
    {
      type: "create",
      collection: C.REFERRALS,
      id: uid,
      data: referral
    }
  ]);

  return {
    uid,
    profile,
    message: "Registration completed. Payment approval is pending."
  };
}

/* =========================================================
   MEMBER DASHBOARD
   ========================================================= */

async function getMemberDashboard(env, uid) {
  const profile = await getMemberProfile(env, uid);

  const [
    tasks,
    submissions,
    referrals,
    notifications,
    transactions
  ] = await Promise.all([
    listAllDocuments(env, C.TASKS, 1000),
    listAllDocuments(env, C.SUBMISSIONS, 5000),
    listAllDocuments(env, C.REFERRALS, 5000),
    listAllDocuments(env, C.NOTIFICATIONS, 1000),
    listAllDocuments(env, C.LEDGER, 5000)
  ]);

  const memberTasks = tasks
    .filter(item => item.data.active === true)
    .map(item => ({
      id: item.id,
      ...item.data
    }));

  const memberSubmissions = submissions
    .filter(item => item.data.uid === uid)
    .map(item => ({
      id: item.id,
      ...item.data
    }));

  const memberReferrals = referrals
    .filter(item => item.data.sponsorUid === uid)
    .map(item => ({
      id: item.id,
      ...item.data
    }));

  const memberNotifications = notifications
    .filter(item =>
      item.data.uid === uid ||
      item.data.uid === null
    )
    .map(item => ({
      id: item.id,
      ...item.data
    }))
    .sort((a, b) =>
      String(b.createdAt || "").localeCompare(
        String(a.createdAt || "")
      )
    );

  const memberTransactions = transactions
    .filter(item => item.data.uid === uid)
    .map(item => ({
      id: item.id,
      ...item.data
    }))
    .sort((a, b) =>
      String(b.createdAt || "").localeCompare(
        String(a.createdAt || "")
      )
    );

  return {
    profile,

    balances: {
      cashBalance: safeNumber(profile.cashBalance),
      pointsBalance: safeNumber(profile.pointsBalance),
      referralBalance: safeNumber(profile.referralBalance)
    },

    tasks: memberTasks,
    submissions: memberSubmissions,
    referrals: memberReferrals,
    notifications: memberNotifications,
    transactions: memberTransactions,

    registration: {
      fee: CONFIG.REGISTRATION_FEE,
      status: profile.registrationStatus,
      paymentStatus: profile.paymentStatus
    }
  };
}

/* =========================================================
   REGISTRATION PAYMENT SUBMISSION
   ========================================================= */

async function submitRegistrationPayment(
  env,
  uid,
  body
) {
  const profile = await getMemberProfile(env, uid);

  if (
    profile.paymentStatus === "approved" ||
    profile.registrationStatus === "approved"
  ) {
    throw new Error("Registration payment is already approved.");
  }

  const method = safeString(body.method, 50);
  const transactionReference = safeString(
    body.transactionReference || body.reference,
    150
  );

  const allowedMethods = [
    "Airtel Money",
    "M-Pesa",
    "Orange Money",
    "Afrimoney"
  ];

  if (!allowedMethods.includes(method)) {
    throw new Error("Unsupported payment method.");
  }

  if (!transactionReference) {
    throw new Error("Payment transaction reference is required.");
  }

  const existing = await listAllDocuments(
    env,
    C.REGISTRATION_PAYMENTS,
    5000
  );

  const duplicate = existing.some(item =>
    item.data.transactionReference === transactionReference &&
    item.data.status !== "rejected"
  );

  if (duplicate) {
    throw new Error("This payment reference has already been submitted.");
  }

  const paymentId = randomId();
  const timestamp = nowISO();

  const payment = {
    uid,
    amount: CONFIG.REGISTRATION_FEE,
    method,
    transactionReference,
    status: "pending",
    createdAt: timestamp,
    updatedAt: timestamp
  };

  await firestoreCommit(env, [
    {
      type: "create",
      collection: C.REGISTRATION_PAYMENTS,
      id: paymentId,
      data: payment
    }
  ]);

  return {
    paymentId,
    payment,
    message: "Registration payment submitted for review."
  };
}

/* =========================================================
   REFERRAL COMMISSION PROCESSING
   ========================================================= */

async function processReferralCommissions(
  env,
  memberUid
) {
  const referralResult = await getDocument(
    env,
    C.REFERRALS,
    memberUid
  );

  if (!referralResult.exists) {
    return {
      processed: false,
      reason: "No referral record."
    };
  }

  const referral = referralResult.data;

  if (referral.commissionsProcessed === true) {
    return {
      processed: false,
      reason: "Commissions already processed."
    };
  }

  const levels = [];
  let currentUid = referral.sponsorUid;

  for (let level = 1; level <= 3; level++) {
    if (!currentUid) break;

    const sponsor = await getDocument(
      env,
      C.USERS,
      currentUid
    );

    if (!sponsor.exists) break;

    levels.push({
      level,
      uid: currentUid,
      profile: sponsor.data,
      updateTime: sponsor.updateTime,
      amount: CONFIG.REFERRAL_COMMISSIONS[level]
    });

    currentUid = sponsor.data.sponsorUid || null;
  }

  const writes = [];

  for (const item of levels) {
    const commissionId =
      `${memberUid}_LEVEL_${item.level}`;

    const commission = await getDocument(
      env,
      C.COMMISSIONS,
      commissionId
    );

    if (commission.exists) {
      continue;
    }

    const newBalance =
      safeNumber(item.profile.referralBalance) +
      item.amount;

    const newCashBalance =
      safeNumber(item.profile.cashBalance) +
      item.amount;

    const updatedSponsor = {
      ...item.profile,
      referralBalance: newBalance,
      cashBalance: newCashBalance,
      updatedAt: nowISO()
    };

    writes.push({
      type: "create",
      collection: C.COMMISSIONS,
      id: commissionId,
      data: {
        uid: item.uid,
        referredUid: memberUid,
        level: item.level,
        amount: item.amount,
        status: "credited",
        createdAt: nowISO()
      }
    });

    writes.push({
      type: "update",
      collection: C.USERS,
      id: item.uid,
      updateTime: item.updateTime,
      data: updatedSponsor
    });

    writes.push({
      type: "create",
      collection: C.LEDGER,
      id: `REF_${commissionId}`,
      data: {
        uid: item.uid,
        type: "referral_commission",
        amount: item.amount,
        level: item.level,
        referredUid: memberUid,
        createdAt: nowISO()
      }
    });
  }

  writes.push({
    type: "update",
    collection: C.REFERRALS,
    id: memberUid,
    updateTime: referralResult.updateTime,
    data: {
      ...referral,
      status: "active",
      commissionsProcessed: true,
      commissionsProcessedAt: nowISO()
    }
  });

  if (writes.length > 500) {
    throw new Error("Too many referral commission writes.");
  }

  await firestoreCommit(env, writes);

  return {
    processed: true,
    commissions: levels.map(item => ({
      level: item.level,
      amount: item.amount,
      sponsorUid: item.uid
    }))
  };
}

/* =========================================================
   REGISTRATION PAYMENT REVIEW
   ========================================================= */

async function reviewRegistrationPayment(
  env,
  admin,
  paymentId,
  body
) {
  const payment = await getDocument(
    env,
    C.REGISTRATION_PAYMENTS,
    paymentId
  );

  if (!payment.exists) {
    throw new Error("Registration payment not found.");
  }

  if (payment.data.status !== "pending") {
    throw new Error("This registration payment has already been reviewed.");
  }

  const decision = safeString(body.status, 30).toLowerCase();

  if (!["approved", "rejected"].includes(decision)) {
    throw new Error("Invalid payment review status.");
  }

  const uid = safeId(payment.data.uid);

  const profile = await getDocument(
    env,
    C.USERS,
    uid
  );

  if (!profile.exists) {
    throw new Error("Member profile not found.");
  }

  const timestamp = nowISO();

  const updatedPayment = {
    ...payment.data,
    status: decision,
    reviewedBy: admin.uid,
    reviewedAt: timestamp
  };

  const updatedProfile = {
    ...profile.data,
    paymentStatus: decision,
    registrationStatus: decision,
    accountStatus: decision,
    status: decision,
    updatedAt: timestamp
  };

  await firestoreCommit(env, [
    {
      type: "update",
      collection: C.REGISTRATION_PAYMENTS,
      id: paymentId,
      updateTime: payment.updateTime,
      data: updatedPayment
    },
    {
      type: "update",
      collection: C.USERS,
      id: uid,
      updateTime: profile.updateTime,
      data: updatedProfile
    }
  ]);

  let referralResult = null;

  if (decision === "approved") {
    referralResult = await processReferralCommissions(
      env,
      uid
    );
  }

  return {
    paymentId,
    uid,
    status: decision,
    referralResult,
    message: `Registration payment ${decision}.`
  };
}

/* =========================================================
   MEMBER ACCESS STATUS
   ========================================================= */

function getMemberAccessStatus(profile) {
  if (
    profile.status === "suspended" ||
    profile.status === "blocked" ||
    profile.accountStatus === "suspended" ||
    profile.accountStatus === "blocked"
  ) {
    return "blocked";
  }

  if (
    profile.paymentStatus !== "approved" ||
    profile.registrationStatus !== "approved"
  ) {
    return "payment_required";
  }

  return "active";
}

/* =========================================================
   END OF PART 3
   Continue directly with PART 4.
   ========================================================= *//* =========================================================
   GAEL TECH API
   VERSION: 14.0
   PART 4/5
   TASKS, WALLET, DEPOSITS AND WITHDRAWALS
   ========================================================= */

const COLLECTION = CONFIG.COLLECTIONS;

/* =========================================================
   TASK SUBMISSION
   ========================================================= */

async function submitTask(env, uid, body) {
  const profile = await getMemberProfile(env, uid);

  if (getMemberAccessStatus(profile) !== "active") {
    throw new Error("Your account is not active.");
  }

  const taskId = safeId(body.taskId);

  const taskResult = await getDocument(
    env,
    COLLECTION.TASKS,
    taskId
  );

  if (!taskResult.exists || taskResult.data.active !== true) {
    throw new Error("This task is not available.");
  }

  const task = taskResult.data;
  const today = getDayKey();

  const submissions = await listAllDocuments(
    env,
    COLLECTION.SUBMISSIONS,
    5000
  );

  const todaySubmissions = submissions.filter(item =>
    item.data.uid === uid &&
    item.data.dayKey === today &&
    item.data.status !== "rejected"
  );

  if (todaySubmissions.length >= CONFIG.DAILY_TASK_LIMIT) {
    throw new Error("You have reached your daily task limit.");
  }

  const duplicate = todaySubmissions.some(item =>
    item.data.taskId === taskId
  );

  if (duplicate) {
    throw new Error("You have already submitted this task today.");
  }

  const submissionId = randomId();
  const timestamp = nowISO();

  const submission = {
    uid,
    taskId,
    taskTitle: safeString(task.title || task.name, 200),
    reward: CONFIG.TASK_REWARD,
    dayKey: today,
    status: "pending",
    submittedAt: timestamp,
    createdAt: timestamp,
    proof: safeString(body.proof || "", 2000)
  };

  await firestoreCommit(env, [
    {
      type: "create",
      collection: COLLECTION.SUBMISSIONS,
      id: submissionId,
      data: submission
    }
  ]);

  return {
    submissionId,
    submission,
    message: "Task submitted successfully. Awaiting admin review."
  };
}

/* =========================================================
   ADMIN TASK REVIEW
   ========================================================= */

async function reviewTaskSubmission(
  env,
  admin,
  submissionId,
  body
) {
  const submission = await getDocument(
    env,
    COLLECTION.SUBMISSIONS,
    submissionId
  );

  if (!submission.exists) {
    throw new Error("Task submission not found.");
  }

  if (submission.data.status !== "pending") {
    throw new Error("This task submission has already been reviewed.");
  }

  const decision = safeString(body.status, 30).toLowerCase();

  if (!["approved", "rejected"].includes(decision)) {
    throw new Error("Invalid task review status.");
  }

  const uid = safeId(submission.data.uid);

  const profile = await getDocument(
    env,
    COLLECTION.USERS,
    uid
  );

  if (!profile.exists) {
    throw new Error("Member profile not found.");
  }

  const timestamp = nowISO();

  const updatedSubmission = {
    ...submission.data,
    status: decision,
    reviewedBy: admin.uid,
    reviewedAt: timestamp
  };

  const writes = [
    {
      type: "update",
      collection: COLLECTION.SUBMISSIONS,
      id: submissionId,
      updateTime: submission.updateTime,
      data: updatedSubmission
    }
  ];

  if (decision === "approved") {
    const reward = CONFIG.TASK_REWARD;

    const ledgerId = `TASK_${submissionId}`;

    const existingLedger = await getDocument(
      env,
      COLLECTION.LEDGER,
      ledgerId
    );

    if (existingLedger.exists) {
      throw new Error("This task reward has already been credited.");
    }

    const updatedProfile = {
      ...profile.data,
      pointsBalance:
        safeNumber(profile.data.pointsBalance) + reward,
      updatedAt: timestamp
    };

    writes.push({
      type: "update",
      collection: COLLECTION.USERS,
      id: uid,
      updateTime: profile.updateTime,
      data: updatedProfile
    });

    writes.push({
      type: "create",
      collection: COLLECTION.LEDGER,
      id: ledgerId,
      data: {
        uid,
        type: "task_reward",
        amount: reward,
        currency: "POINTS",
        submissionId,
        createdAt: timestamp
      }
    });
  }

  await firestoreCommit(env, writes);

  return {
    submissionId,
    status: decision,
    reward: decision === "approved" ? CONFIG.TASK_REWARD : 0,
    message: decision === "approved"
      ? "Task approved and points credited."
      : "Task rejected."
  };
}

/* =========================================================
   MEMBER WALLET
   ========================================================= */

async function getWallet(env, uid) {
  const profile = await getMemberProfile(env, uid);

  return {
    uid,
    cashBalance: safeNumber(profile.cashBalance),
    pointsBalance: safeNumber(profile.pointsBalance),
    referralBalance: safeNumber(profile.referralBalance),
    totalDeposits: safeNumber(profile.totalDeposits),
    totalWithdrawals: safeNumber(profile.totalWithdrawals),

    rules: {
      minimumWithdrawal: CONFIG.MIN_WITHDRAWAL,
      taskReward: CONFIG.TASK_REWARD,
      pointsAreCash: false,
      pointsWithdrawable: false,
      pointsConvertible: false
    }
  };
}

/* =========================================================
   DEPOSIT SUBMISSION
   ========================================================= */

async function submitDeposit(env, uid, body) {
  const profile = await getMemberProfile(env, uid);

  if (getMemberAccessStatus(profile) !== "active") {
    throw new Error("Your account is not active.");
  }

  const amount = safeNumber(body.amount, 1, 100000000);

  if (amount < 1000) {
    throw new Error("Minimum deposit amount is 1,000 FC.");
  }

  const method = safeString(body.method, 50);

  const allowedMethods = [
    "Airtel Money",
    "M-Pesa",
    "Orange Money",
    "Afrimoney"
  ];

  if (!allowedMethods.includes(method)) {
    throw new Error("Unsupported deposit method.");
  }

  const reference = safeString(
    body.transactionReference || body.reference,
    150
  );

  if (!reference) {
    throw new Error("Transaction reference is required.");
  }

  const deposits = await listAllDocuments(
    env,
    COLLECTION.DEPOSITS,
    5000
  );

  const duplicate = deposits.some(item =>
    item.data.transactionReference === reference &&
    item.data.status !== "rejected"
  );

  if (duplicate) {
    throw new Error("This transaction reference has already been used.");
  }

  const depositId = randomId();
  const timestamp = nowISO();

  const deposit = {
    uid,
    amount,
    method,
    transactionReference: reference,
    status: "pending",
    createdAt: timestamp,
    updatedAt: timestamp
  };

  await firestoreCommit(env, [
    {
      type: "create",
      collection: COLLECTION.DEPOSITS,
      id: depositId,
      data: deposit
    }
  ]);

  return {
    depositId,
    deposit,
    message: "Deposit submitted for administrator review."
  };
}

/* =========================================================
   ADMIN DEPOSIT REVIEW
   ========================================================= */

async function reviewDeposit(
  env,
  admin,
  depositId,
  body
) {
  const deposit = await getDocument(
    env,
    COLLECTION.DEPOSITS,
    depositId
  );

  if (!deposit.exists) {
    throw new Error("Deposit not found.");
  }

  if (deposit.data.status !== "pending") {
    throw new Error("This deposit has already been reviewed.");
  }

  const decision = safeString(body.status, 30).toLowerCase();

  if (!["approved", "rejected"].includes(decision)) {
    throw new Error("Invalid deposit review status.");
  }

  const uid = safeId(deposit.data.uid);

  const profile = await getDocument(
    env,
    COLLECTION.USERS,
    uid
  );

  if (!profile.exists) {
    throw new Error("Member profile not found.");
  }

  const timestamp = nowISO();

  const updatedDeposit = {
    ...deposit.data,
    status: decision,
    reviewedBy: admin.uid,
    reviewedAt: timestamp,
    updatedAt: timestamp
  };

  const writes = [
    {
      type: "update",
      collection: COLLECTION.DEPOSITS,
      id: depositId,
      updateTime: deposit.updateTime,
      data: updatedDeposit
    }
  ];

  if (decision === "approved") {
    const transactionId = `DEPOSIT_${depositId}`;

    const existingTransaction = await getDocument(
      env,
      COLLECTION.LEDGER,
      transactionId
    );

    if (existingTransaction.exists) {
      throw new Error("This deposit has already been credited.");
    }

    const amount = safeNumber(deposit.data.amount);

    writes.push({
      type: "update",
      collection: COLLECTION.USERS,
      id: uid,
      updateTime: profile.updateTime,
      data: {
        ...profile.data,
        cashBalance:
          safeNumber(profile.data.cashBalance) + amount,
        totalDeposits:
          safeNumber(profile.data.totalDeposits) + amount,
        updatedAt: timestamp
      }
    });

    writes.push({
      type: "create",
      collection: COLLECTION.LEDGER,
      id: transactionId,
      data: {
        uid,
        type: "deposit",
        amount,
        currency: "FC",
        depositId,
        createdAt: timestamp
      }
    });
  }

  await firestoreCommit(env, writes);

  return {
    depositId,
    status: decision,
    message: `Deposit ${decision}.`
  };
}

/* =========================================================
   WITHDRAWAL REQUEST
   ========================================================= */

async function submitWithdrawal(env, uid, body) {
  const profile = await getMemberProfile(env, uid);

  if (getMemberAccessStatus(profile) !== "active") {
    throw new Error("Your account is not active.");
  }

  const amount = safeNumber(body.amount, 1, 100000000);

  if (amount < CONFIG.MIN_WITHDRAWAL) {
    throw new Error(
      `Minimum withdrawal is ${CONFIG.MIN_WITHDRAWAL} FC.`
    );
  }

  const balance = safeNumber(profile.cashBalance);

  if (balance < amount) {
    throw new Error("Insufficient wallet balance.");
  }

  const method = safeString(body.method, 50);

  const allowedMethods = [
    "Airtel Money",
    "M-Pesa",
    "Orange Money",
    "Afrimoney"
  ];

  if (!allowedMethods.includes(method)) {
    throw new Error("Unsupported withdrawal method.");
  }

  const phone = normalizePhone(body.phone);

  if (!/^\+?\d{8,20}$/.test(phone)) {
    throw new Error("A valid mobile money number is required.");
  }

  const withdrawalId = randomId();
  const timestamp = nowISO();

  const withdrawal = {
    uid,
    amount,
    method,
    phone,
    status: "pending",
    transferReference: null,
    createdAt: timestamp,
    updatedAt: timestamp
  };

  const updatedProfile = {
    ...profile,
    cashBalance: balance - amount,
    updatedAt: timestamp
  };

  await firestoreCommit(env, [
    {
      type: "update",
      collection: COLLECTION.USERS,
      id: uid,
      updateTime: (
        await getDocument(env, COLLECTION.USERS, uid)
      ).updateTime,
      data: updatedProfile
    },
    {
      type: "create",
      collection: COLLECTION.WITHDRAWALS,
      id: withdrawalId,
      data: withdrawal
    }
  ]);

  return {
    withdrawalId,
    withdrawal,
    message: "Withdrawal request submitted."
  };
}

/* =========================================================
   ADMIN WITHDRAWAL REVIEW
   ========================================================= */

async function reviewWithdrawal(
  env,
  admin,
  withdrawalId,
  body
) {
  const withdrawal = await getDocument(
    env,
    COLLECTION.WITHDRAWALS,
    withdrawalId
  );

  if (!withdrawal.exists) {
    throw new Error("Withdrawal request not found.");
  }

  const currentStatus = withdrawal.data.status;

  const decision = safeString(
    body.status,
    30
  ).toLowerCase();

  if (!["approved", "rejected", "paid"].includes(decision)) {
    throw new Error("Invalid withdrawal status.");
  }

  if (currentStatus !== "pending" && currentStatus !== "approved") {
    throw new Error("This withdrawal cannot be reviewed again.");
  }

  if (decision === "paid" && currentStatus !== "approved") {
    throw new Error("Only approved withdrawals can be marked paid.");
  }

  const uid = safeId(withdrawal.data.uid);

  const profile = await getDocument(
    env,
    COLLECTION.USERS,
    uid
  );

  if (!profile.exists) {
    throw new Error("Member profile not found.");
  }

  const timestamp = nowISO();

  const updatedWithdrawal = {
    ...withdrawal.data,
    status: decision,
    reviewedBy: admin.uid,
    reviewedAt: timestamp,
    updatedAt: timestamp
  };

  const writes = [
    {
      type: "update",
      collection: COLLECTION.WITHDRAWALS,
      id: withdrawalId,
      updateTime: withdrawal.updateTime,
      data: updatedWithdrawal
    }
  ];

  if (decision === "rejected") {
    if (currentStatus !== "pending") {
      throw new Error("An approved withdrawal cannot be rejected here.");
    }

    const amount = safeNumber(withdrawal.data.amount);

    writes.push({
      type: "update",
      collection: COLLECTION.USERS,
      id: uid,
      updateTime: profile.updateTime,
      data: {
        ...profile.data,
        cashBalance:
          safeNumber(profile.data.cashBalance) + amount,
        updatedAt: timestamp
      }
    });
  }

  if (decision === "paid") {
    const reference = safeString(
      body.transferReference,
      150
    );

    if (!reference) {
      throw new Error("Transfer reference is required.");
    }

    updatedWithdrawal.transferReference = reference;
    updatedWithdrawal.paidAt = timestamp;

    const transactionId = `WITHDRAWAL_${withdrawalId}`;

    writes.push({
      type: "create",
      collection: COLLECTION.LEDGER,
      id: transactionId,
      data: {
        uid,
        type: "withdrawal",
        amount: safeNumber(withdrawal.data.amount),
        currency: "FC",
        withdrawalId,
        transferReference: reference,
        createdAt: timestamp
      }
    });

    writes[0].data = updatedWithdrawal;
  }

  await firestoreCommit(env, writes);

  return {
    withdrawalId,
    status: decision,
    message: decision === "paid"
      ? "Withdrawal marked as paid."
      : `Withdrawal ${decision}.`
  };
}

/* =========================================================
   END OF PART 4
   Continue directly with PART 5.
   ========================================================= *//* =========================================================
   GAEL TECH API
   VERSION: 14.0
   PART 5/5
   ADMIN PANEL, ROUTERS AND WORKER EXPORT
   ========================================================= */

const ADMIN_COLLECTIONS = CONFIG.COLLECTIONS;

/* =========================================================
   ADMIN ACTIVITY LOGS
   ========================================================= */

async function writeAdminLog(env, admin, details) {
  const id = randomId();

  const log = {
    adminUid: admin.uid,
    adminEmail: admin.email,
    action: safeString(details.action, 100),
    targetId: safeString(details.targetId || "", 150),
    details: safeString(details.details || "", 1000),
    createdAt: nowISO()
  };

  await createDocument(
    env,
    ADMIN_COLLECTIONS.ADMIN_LOGS,
    id,
    log
  );

  return {
    id,
    ...log
  };
}

/* =========================================================
   ADMIN OVERVIEW
   ========================================================= */

async function getAdminOverview(env) {
  const [
    users,
    registrationPayments,
    deposits,
    withdrawals,
    referrals,
    submissions
  ] = await Promise.all([
    listAllDocuments(env, ADMIN_COLLECTIONS.USERS, 5000),
    listAllDocuments(env, ADMIN_COLLECTIONS.REGISTRATION_PAYMENTS, 5000),
    listAllDocuments(env, ADMIN_COLLECTIONS.DEPOSITS, 5000),
    listAllDocuments(env, ADMIN_COLLECTIONS.WITHDRAWALS, 5000),
    listAllDocuments(env, ADMIN_COLLECTIONS.REFERRALS, 5000),
    listAllDocuments(env, ADMIN_COLLECTIONS.SUBMISSIONS, 5000)
  ]);

  const userData = users.map(item => ({
    uid: item.id,
    ...item.data
  }));

  const activeUsers = userData.filter(user =>
    user.registrationStatus === "approved" &&
    user.paymentStatus === "approved" &&
    user.status !== "suspended" &&
    user.status !== "blocked"
  );

  const suspendedUsers = userData.filter(user =>
    user.status === "suspended" ||
    user.status === "blocked"
  );

  const pendingRegistrationPayments =
    registrationPayments.filter(item =>
      item.data.status === "pending"
    );

  const pendingDeposits = deposits.filter(item =>
    item.data.status === "pending"
  );

  const pendingWithdrawals = withdrawals.filter(item =>
    item.data.status === "pending"
  );

  const approvedDeposits = deposits.filter(item =>
    item.data.status === "approved"
  );

  const paidWithdrawals = withdrawals.filter(item =>
    item.data.status === "paid"
  );

  return {
    statistics: {
      totalUsers: userData.length,
      activeUsers: activeUsers.length,
      pendingUsers: userData.filter(user =>
        user.registrationStatus === "pending"
      ).length,
      suspendedUsers: suspendedUsers.length,

      totalReferrals: referrals.length,

      pendingRegistrationPayments:
        pendingRegistrationPayments.length,

      pendingDeposits: pendingDeposits.length,
      pendingWithdrawals: pendingWithdrawals.length,

      totalDeposits: approvedDeposits.reduce(
        (sum, item) =>
          sum + safeNumber(item.data.amount),
        0
      ),

      totalWithdrawals: paidWithdrawals.reduce(
        (sum, item) =>
          sum + safeNumber(item.data.amount),
        0
      ),

      pendingTasks: submissions.filter(item =>
        item.data.status === "pending"
      ).length
    },

    recentUsers: userData
      .sort((a, b) =>
        String(b.createdAt || "").localeCompare(
          String(a.createdAt || "")
        )
      )
      .slice(0, 10),

    recentRegistrationPayments:
      pendingRegistrationPayments.slice(0, 10),

    recentDeposits: deposits.slice(-10).reverse(),

    recentWithdrawals: withdrawals.slice(-10).reverse()
  };
}

/* =========================================================
   ADMIN COLLECTION ACCESS
   ========================================================= */

async function getAdminCollection(env, collection, limit = 100) {
  const allowedCollections = Object.values(
    ADMIN_COLLECTIONS
  );

  if (!allowedCollections.includes(collection)) {
    throw new Error("Collection access denied.");
  }

  const documents = await listAllDocuments(
    env,
    collection,
    Math.min(
      safeNumber(limit, 1, 1000),
      1000
    )
  );

  return {
    collection,
    total: documents.length,
    documents: documents.map(item => ({
      id: item.id,
      ...item.data
    }))
  };
}

/* =========================================================
   ADMIN USER MANAGEMENT
   ========================================================= */

async function updateUserStatus(
  env,
  admin,
  uid,
  body
) {
  const userId = safeId(uid);

  const profile = await getDocument(
    env,
    ADMIN_COLLECTIONS.USERS,
    userId
  );

  if (!profile.exists) {
    throw new Error("User not found.");
  }

  if (userId === admin.uid) {
    throw new Error("You cannot change your own account status.");
  }

  const status = safeString(
    body.status,
    30
  ).toLowerCase();

  const allowedStatuses = [
    "active",
    "suspended",
    "blocked"
  ];

  if (!allowedStatuses.includes(status)) {
    throw new Error("Invalid account status.");
  }

  const timestamp = nowISO();

  const updatedProfile = {
    ...profile.data,
    status,
    accountStatus: status,
    updatedAt: timestamp,
    lastStatusChangedBy: admin.uid
  };

  await firestoreCommit(env, [
    {
      type: "update",
      collection: ADMIN_COLLECTIONS.USERS,
      id: userId,
      updateTime: profile.updateTime,
      data: updatedProfile
    }
  ]);

  await writeAdminLog(env, admin, {
    action: "USER_STATUS_UPDATED",
    targetId: userId,
    details: `User status changed to ${status}.`
  });

  return {
    uid: userId,
    status,
    message: "User status updated."
  };
}

/* =========================================================
   ADMIN NOTIFICATIONS
   ========================================================= */

async function createNotification(
  env,
  admin,
  body
) {
  const title = safeString(body.title, 150);
  const message = safeString(body.message, 2000);

  if (!title || !message) {
    throw new Error("Notification title and message are required.");
  }

  const targetUid = body.uid
    ? safeId(body.uid)
    : null;

  if (targetUid) {
    const user = await getDocument(
      env,
      ADMIN_COLLECTIONS.USERS,
      targetUid
    );

    if (!user.exists) {
      throw new Error("Notification recipient not found.");
    }
  }

  const notificationId = randomId();
  const timestamp = nowISO();

  const notification = {
    uid: targetUid,
    title,
    message,
    type: safeString(body.type || "announcement", 50),
    read: false,
    createdBy: admin.uid,
    createdAt: timestamp
  };

  await createDocument(
    env,
    ADMIN_COLLECTIONS.NOTIFICATIONS,
    notificationId,
    notification
  );

  await writeAdminLog(env, admin, {
    action: "NOTIFICATION_CREATED",
    targetId: notificationId,
    details: targetUid
      ? "Individual notification created."
      : "Broadcast notification created."
  });

  return {
    notificationId,
    notification,
    message: "Notification created."
  };
}

/* =========================================================
   ADMIN TASK MANAGEMENT
   ========================================================= */

async function saveTask(env, admin, body) {
  const taskId = body.taskId
    ? safeId(body.taskId)
    : randomId();

  const title = safeString(body.title, 200);
  const description = safeString(body.description, 2000);

  if (!title || !description) {
    throw new Error("Task title and description are required.");
  }

  const existing = await getDocument(
    env,
    ADMIN_COLLECTIONS.TASKS,
    taskId
  );

  const timestamp = nowISO();

  const task = {
    title,
    description,
    category: safeString(body.category || "daily", 50),
    reward: CONFIG.TASK_REWARD,
    active: body.active !== false,
    updatedAt: timestamp,
    updatedBy: admin.uid,
    createdAt: existing.exists
      ? existing.data.createdAt
      : timestamp
  };

  if (existing.exists) {
    await firestoreCommit(env, [
      {
        type: "update",
        collection: ADMIN_COLLECTIONS.TASKS,
        id: taskId,
        updateTime: existing.updateTime,
        data: task
      }
    ]);
  } else {
    await firestoreCommit(env, [
      {
        type: "create",
        collection: ADMIN_COLLECTIONS.TASKS,
        id: taskId,
        data: task
      }
    ]);
  }

  await writeAdminLog(env, admin, {
    action: existing.exists
      ? "TASK_UPDATED"
      : "TASK_CREATED",
    targetId: taskId,
    details: title
  });

  return {
    taskId,
    task,
    message: "Task saved successfully."
  };
}

/* =========================================================
   ADMIN ROUTER
   ========================================================= */

async function adminRouter(request, env, admin) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;

  if (method === "GET" && path === "/admin/overview") {
    return success({
      overview: await getAdminOverview(env)
    });
  }

  if (method === "GET" && path === "/admin/users") {
    return success(
      await getAdminCollection(
        env,
        ADMIN_COLLECTIONS.USERS,
        Number(url.searchParams.get("limit") || 100)
      )
    );
  }

  if (method === "GET" && path === "/admin/registration-payments") {
    return success(
      await getAdminCollection(
        env,
        ADMIN_COLLECTIONS.REGISTRATION_PAYMENTS
      )
    );
  }

  if (method === "GET" && path === "/admin/deposits") {
    return success(
      await getAdminCollection(
        env,
        ADMIN_COLLECTIONS.DEPOSITS
      )
    );
  }

  if (method === "GET" && path === "/admin/withdrawals") {
    return success(
      await getAdminCollection(
        env,
        ADMIN_COLLECTIONS.WITHDRAWALS
      )
    );
  }

  if (method === "GET" && path === "/admin/referrals") {
    return success(
      await getAdminCollection(
        env,
        ADMIN_COLLECTIONS.REFERRALS
      )
    );
  }

  if (method === "GET" && path === "/admin/tasks") {
    return success(
      await getAdminCollection(
        env,
        ADMIN_COLLECTIONS.TASKS
      )
    );
  }

  if (method === "GET" && path === "/admin/notifications") {
    return success(
      await getAdminCollection(
        env,
        ADMIN_COLLECTIONS.NOTIFICATIONS
      )
    );
  }

  if (method === "GET" && path === "/admin/logs") {
    return success(
      await getAdminCollection(
        env,
        ADMIN_COLLECTIONS.ADMIN_LOGS
      )
    );
  }

  if (method !== "POST" && method !== "PATCH") {
    return failure("Admin route not found.", 404);
  }

  const body = await request.json();

  if (path === "/admin/registration-payments/review") {
    const paymentId = safeId(body.paymentId);

    const result = await reviewRegistrationPayment(
      env,
      admin,
      paymentId,
      body
    );

    await writeAdminLog(env, admin, {
      action: "REGISTRATION_PAYMENT_REVIEWED",
      targetId: paymentId,
      details: result.status
    });

    return success(result);
  }

  if (path === "/admin/deposits/review") {
    const depositId = safeId(body.depositId);

    const result = await reviewDeposit(
      env,
      admin,
      depositId,
      body
    );

    await writeAdminLog(env, admin, {
      action: "DEPOSIT_REVIEWED",
      targetId: depositId,
      details: result.status
    });

    return success(result);
  }

  if (path === "/admin/withdrawals/review") {
    const withdrawalId = safeId(body.withdrawalId);

    const result = await reviewWithdrawal(
      env,
      admin,
      withdrawalId,
      body
    );

    await writeAdminLog(env, admin, {
      action: "WITHDRAWAL_REVIEWED",
      targetId: withdrawalId,
      details: result.status
    });

    return success(result);
  }

  if (path === "/admin/users/status") {
    const uid = safeId(body.uid);

    return success(
      await updateUserStatus(env, admin, uid, body)
    );
  }

  if (path === "/admin/notifications/create") {
    return success(
      await createNotification(env, admin, body)
    );
  }

  if (path === "/admin/tasks/save") {
    return success(
      await saveTask(env, admin, body)
    );
  }

  if (path === "/admin/tasks/review") {
    const submissionId = safeId(body.submissionId);

    const result = await reviewTaskSubmission(
      env,
      admin,
      submissionId,
      body
    );

    await writeAdminLog(env, admin, {
      action: "TASK_SUBMISSION_REVIEWED",
      targetId: submissionId,
      details: result.status
    });

    return success(result);
  }

  return failure("Admin route not found.", 404);
}

/* =========================================================
   MEMBER ROUTER
   ========================================================= */

async function memberRouter(request, env, user) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;

  if (method === "GET" && path === "/member") {
    const dashboard = await getMemberDashboard(
      env,
      user.uid
    );

    return success({
      dashboard,
      ...dashboard
    });
  }

  if (method === "GET" && path === "/member/profile") {
    return success({
      profile: await getMemberProfile(env, user.uid)
    });
  }

  if (method === "GET" && path === "/member/wallet") {
    return success({
      wallet: await getWallet(env, user.uid)
    });
  }

  if (method !== "POST") {
    return failure("Member route not found.", 404);
  }

  const body = await request.json();

  if (path === "/member/register") {
    return success(
      await registerMember(env, user, body),
      201
    );
  }

  if (path === "/member/registration-payment") {
    return success(
      await submitRegistrationPayment(
        env,
        user.uid,
        body
      ),
      201
    );
  }

  if (path === "/member/task/submit") {
    return success(
      await submitTask(env, user.uid, body),
      201
    );
  }

  if (path === "/member/deposit") {
    return success(
      await submitDeposit(env, user.uid, body),
      201
    );
  }

  if (path === "/member/withdrawal") {
    return success(
      await submitWithdrawal(env, user.uid, body),
      201
    );
  }

  return failure("Member route not found.", 404);
}

/* =========================================================
   MAIN API ROUTER
   ========================================================= */

async function handleRequest(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;

  if (method === "GET" && path === "/health") {
    return success({
      service: CONFIG.SERVICE,
      version: CONFIG.VERSION,
      status: "online",
      verificationRequired: false,
      features: [
        "firebase-authentication",
        "email-verification-not-required",
        "phone-verification-not-required",
        "member-registration",
        "member-profile",
        "member-dashboard",
        "registration-payments",
        "registration-payment-review",
        "referral-commissions",
        "task-submissions",
        "task-review",
        "daily-task-limit",
        "points-ledger",
        "wallet",
        "deposit-submission",
        "deposit-review",
        "withdrawal-requests",
        "withdrawal-review",
        "admin-overview",
        "admin-user-management",
        "admin-notifications",
        "admin-task-management",
        "admin-activity-logs"
      ]
    });
  }

  if (path === "/") {
    return success({
      service: CONFIG.SERVICE,
      version: CONFIG.VERSION,
      status: "online"
    });
  }

  if (method === "OPTIONS") {
    return new Response(null, {
      status: 204
    });
  }

  if (!["GET", "POST", "PATCH"].includes(method)) {
    return failure("Method not allowed.", 405);
  }

  const user = await authenticateRequest(
    request,
    env
  );

  if (path.startsWith("/admin/")) {
    const admin = await requireAdmin(
      request,
      env
    );

    return adminRouter(
      request,
      env,
      admin
    );
  }

  if (
    path === "/member" ||
    path.startsWith("/member/")
  ) {
    return memberRouter(
      request,
      env,
      user
    );
  }

  return failure("API endpoint not found.", 404);
}

/* =========================================================
   CLOUDFLARE WORKER EXPORT
   ========================================================= */

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("Origin") || "";

    if (
      origin &&
      !CONFIG.ALLOWED_ORIGINS.includes(origin)
    ) {
      return failure("Origin not allowed.", 403);
    }

    if (request.method === "OPTIONS") {
      return withCors(
        new Response(null, { status: 204 }),
        origin
      );
    }

    try {
      const response = await handleRequest(
        request,
        env
      );

      return withCors(response, origin);

    } catch (error) {
      console.error("GAEL TECH API ERROR:", error);

      const status =
        error.status === 404 ? 404 :
        error.status === 409 ? 409 :
        error.status === 401 ? 401 :
        error.message?.includes("access denied") ? 403 :
        400;

      return withCors(
        failure(
          error.message || "Internal server error.",
          status
        ),
        origin
      );
    }
  }
};

/* =========================================================
   END OF GAEL TECH API VERSION 14.0
   ========================================================= */
