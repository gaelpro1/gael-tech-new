/* =========================================================
   GAEL TECH API — VERSION 18.1
   PART 1/9 — CONFIGURATION & CORE FUNCTIONS
========================================================= */

const CONFIG = Object.freeze({

  SERVICE: "GAEL TECH API",
  VERSION: "18.1",

  ADMIN_EMAIL: "gaelmpango080@gmail.com",

  FIREBASE_PROJECT_ID: "gael-tech",

   FIREBASE_WEB_API_KEY:
  "AIzaSyCgNAYXZJ0tlQtpvEQpvoY6t-UytmFP-mI",

  FIREBASE_AUTH_DOMAIN:
    "gael-tech.firebaseapp.com",

  FIREBASE_DATABASE_URL:
    "https://gael-tech-default-rtdb.europe-west1.firebasedatabase.app",

  ALLOWED_ORIGIN:
    "https://gaelpro1.github.io",

  REGISTRATION_FEE: 5000,

  MINIMUM_WITHDRAWAL: 10000,
  // Backward-compatible key used by withdrawal validation and system summary.
  MIN_WITHDRAWAL: 10000,

  TASK_REWARD_POINTS: 50,

  DAILY_TASK_LIMIT: 3,

  REFERRAL_COMMISSIONS: Object.freeze({
    1: 1500,
    2: 750,
    3: 300
  }),

  CURRENCY: "FC",

  POINTS_CURRENCY: "POINTS",

  COLLECTIONS: Object.freeze({

    USERS: "users",

    REFERRAL_CODES: "referralCodes",

    REFERRALS: "referrals",

    REFERRAL_COMMISSIONS: "referralCommissions",

    REGISTRATION_PAYMENTS: "registrationPayments",

    DEPOSITS: "deposits",

    WITHDRAWALS: "withdrawals",

    TRANSACTIONS: "transactions",

    TASKS: "tasks",

    TASK_SUBMISSIONS: "taskSubmissions",

    NOTIFICATIONS: "notifications",

    ADMIN_LOGS: "adminLogs"

  }),

  PAYMENT_METHODS: Object.freeze([
    "Airtel Money",
    "M-Pesa",
    "Orange Money",
    "Afrimoney"
  ]),

  ACCOUNT_STATUSES: Object.freeze([
    "pending",
    "active",
    "suspended",
    "blocked"
  ])

});


/* =========================================================
   CUSTOM API ERROR
========================================================= */

class APIError extends Error {

  constructor(status, message, details = null) {

    super(message);

    this.name = "APIError";

    this.status = status;

    this.details = details;

  }

}


/* =========================================================
   GENERAL HELPERS
========================================================= */

function nowISO() {

  return new Date().toISOString();

}


function generateId() {

  return crypto.randomUUID();

}


function normalizeEmail(email) {

  return String(email || "")
    .trim()
    .toLowerCase();

}


function normalizePhone(phone) {

  return String(phone || "")
    .replace(/[^\d+]/g, "")
    .trim();

}


function safeString(value, maxLength = 500) {

  return String(value ?? "")
    .trim()
    .slice(0, maxLength);

}


function validAmount(value) {

  const amount = Number(value);

  if (
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    throw new APIError(
      400,
      "Invalid amount."
    );
  }

  return amount;

}


function requireString(
  value,
  fieldName,
  maxLength = 500
) {

  const result = safeString(value, maxLength);

  if (!result) {

    throw new APIError(
      400,
      `${fieldName} is required.`
    );

  }

  return result;

}


function assertMethod(request, expectedMethod) {

  if (
    request.method.toUpperCase() !==
    expectedMethod.toUpperCase()
  ) {

    throw new APIError(
      405,
      "Method not allowed."
    );

  }

}


/* =========================================================
   JSON RESPONSE HELPERS
========================================================= */

function jsonResponse(
  data,
  status = 200,
  additionalHeaders = {}
) {

  return new Response(
    JSON.stringify(data),
    {
      status,

      headers: {
        "Content-Type":
          "application/json; charset=utf-8",

        "Cache-Control":
          "no-store, no-cache, must-revalidate",

        ...additionalHeaders
      }
    }
  );

}


function successResponse(
  data = {},
  status = 200
) {

  return jsonResponse(
    {
      success: true,
      ...data
    },
    status
  );

}


function errorResponse(
  message,
  status = 500,
  details = null
) {

  const response = {
    success: false,
    error: message
  };

  if (details !== null) {
    response.details = details;
  }

  return jsonResponse(response, status);

}


/* =========================================================
   CORS CONFIGURATION
========================================================= */

function getCORSHeaders(request) {

  const origin = request.headers.get("Origin");

  const headers = new Headers();

  if (
    !origin ||
    origin === CONFIG.ALLOWED_ORIGIN
  ) {

    headers.set(
      "Access-Control-Allow-Origin",
      CONFIG.ALLOWED_ORIGIN
    );

  }

  headers.set(
    "Access-Control-Allow-Methods",
    "GET, POST, PATCH, PUT, DELETE, OPTIONS"
  );

  headers.set(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization"
  );

  headers.set(
    "Access-Control-Max-Age",
    "86400"
  );

  headers.set(
    "Vary",
    "Origin"
  );

  return headers;

}


function addCORSHeaders(request, response) {

  const headers = new Headers(response.headers);

  const corsHeaders = getCORSHeaders(request);

  for (const [key, value] of corsHeaders.entries()) {

    headers.set(key, value);

  }

  return new Response(
    response.body,
    {
      status: response.status,
      statusText: response.statusText,
      headers
    }
  );

}


function handleOptions(request) {

  const origin = request.headers.get("Origin");

  if (
    origin &&
    origin !== CONFIG.ALLOWED_ORIGIN
  ) {

    return jsonResponse(
      {
        success: false,
        error: "Origin not allowed."
      },
      403
    );

  }

  return new Response(null, {
    status: 204,
    headers: getCORSHeaders(request)
  });

}


/* =========================================================
   REQUEST BODY PARSER
========================================================= */

async function readJSON(request) {

  let body;

  try {

    body = await request.json();

  } catch {

    throw new APIError(
      400,
      "Invalid JSON request body."
    );

  }

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {

    throw new APIError(
      400,
      "Request body must be a JSON object."
    );

  }

  return body;

}


/* =========================================================
   AUTHORIZATION HEADER
========================================================= */

function getBearerToken(request) {

  const authorization =
    request.headers.get("Authorization") || "";

  const match = authorization.match(
    /^Bearer\s+(.+)$/i
  );

  if (!match) {

    throw new APIError(
      401,
      "Authentication token is required."
    );

  }

  return match[1].trim();

}


/* =========================================================
   FIRESTORE DOCUMENT PATHS
========================================================= */

function firestoreDocumentName(
  collection,
  documentId
) {

  if (!collection || !documentId) {

    throw new APIError(
      400,
      "Invalid Firestore document path."
    );

  }

  return (
    `projects/${CONFIG.FIREBASE_PROJECT_ID}` +
    `/databases/(default)/documents/` +
    `${collection}/${encodeURIComponent(documentId)}`
  );

}


function firestoreCollectionURL(collection) {

  return (
    `https://firestore.googleapis.com/v1/` +
    `projects/${CONFIG.FIREBASE_PROJECT_ID}` +
    `/databases/(default)/documents/` +
    `${collection}`
  );

}


/* =========================================================
   FIRESTORE VALUE ENCODER
========================================================= */

function encodeFirestoreValue(value) {

  if (value === null || value === undefined) {

    return {
      nullValue: null
    };

  }

  if (typeof value === "boolean") {

    return {
      booleanValue: value
    };

  }

  if (typeof value === "number") {

    if (!Number.isFinite(value)) {

      throw new APIError(
        400,
        "Invalid numeric Firestore value."
      );

    }

    if (Number.isInteger(value)) {

      return {
        integerValue: String(value)
      };

    }

    return {
      doubleValue: value
    };

  }

  if (typeof value === "string") {

    return {
      stringValue: value
    };

  }

  if (Array.isArray(value)) {

    return {
      arrayValue: {
        values: value.map(
          encodeFirestoreValue
        )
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

  throw new APIError(
    400,
    "Unsupported Firestore value."
  );

}


/* =========================================================
   FIRESTORE FIELD ENCODER
========================================================= */

function encodeFirestoreFields(data) {

  const fields = {};

  for (const [key, value] of Object.entries(data || {})) {

    if (value === undefined) {
      continue;
    }

    fields[key] = encodeFirestoreValue(value);

  }

  return fields;

}


/* =========================================================
   FIRESTORE VALUE DECODER
========================================================= */

function decodeFirestoreValue(value) {

  if (!value) {
    return null;
  }

  if ("nullValue" in value) {
    return null;
  }

  if ("stringValue" in value) {
    return value.stringValue;
  }

  if ("booleanValue" in value) {
    return value.booleanValue;
  }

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

    return (
      value.arrayValue.values || []
    ).map(decodeFirestoreValue);

  }

  if ("mapValue" in value) {

    return decodeFirestoreFields(
      value.mapValue.fields || {}
    );

  }

  return null;

}


/* =========================================================
   FIRESTORE FIELD DECODER
========================================================= */

function decodeFirestoreFields(fields) {

  const result = {};

  for (const [key, value] of Object.entries(fields || {})) {

    result[key] = decodeFirestoreValue(value);

  }

  return result;

}


/* =========================================================
   FIRESTORE DOCUMENT DECODER
========================================================= */

function decodeFirestoreDocument(document) {

  if (!document) {
    return null;
  }

  const name = document.name || "";

  const id = name.split("/").pop();

  return {
    id,
    ...decodeFirestoreFields(
      document.fields || {}
    )
  };

}


/* =========================================================
   DATE HELPERS
========================================================= */

function getStartOfTodayUTC() {

  const date = new Date();

  date.setUTCHours(0, 0, 0, 0);

  return date.toISOString();

}


function isTodayUTC(value) {

  if (!value) {
    return false;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return false;
  }

  return (
    date.toISOString().slice(0, 10) ===
    nowISO().slice(0, 10)
  );

}

/* =========================================================
   SORTING HELPERS — CORRECTED
========================================================= */

function sortNewest(items) {

  // Ensure the input is an array
  if (!Array.isArray(items)) {
    return [];
  }

  function getTimestamp(item) {

    if (!item || typeof item !== "object") {
      return 0;
    }

    const value =
      item.createdAt ??
      item.updatedAt ??
      item.timestamp ??
      item.created_at ??
      item.date ??
      null;

    if (value === null || value === undefined) {
      return 0;
    }

    // Firestore Timestamp object
    if (typeof value.toDate === "function") {
      const time = value.toDate().getTime();
      return Number.isFinite(time) ? time : 0;
    }

    // Firestore REST timestamp
    if (typeof value === "object") {

      const seconds =
        value.seconds ??
        value._seconds ??
        value.epochSeconds;

      if (seconds !== undefined) {
        const time = Number(seconds) * 1000;
        return Number.isFinite(time) ? time : 0;
      }
    }

    // Numeric timestamp
    if (typeof value === "number") {
      return Number.isFinite(value) ? value : 0;
    }

    // Date string
    const time = new Date(value).getTime();

    return Number.isFinite(time) ? time : 0;
  }

  return items
    .filter(item =>
      item !== null &&
      typeof item === "object" &&
      !Array.isArray(item)
    )
    .sort((a, b) => {
      return getTimestamp(b) - getTimestamp(a);
    });
}


/* =========================================================
   PART 1 COMPLETE
   NEXT: PART 2/9 — FIREBASE AUTHENTICATION
   AND SECURE FIRESTORE CONNECTION
========================================================= *//* =========================================================
   PART 2/9 — FIREBASE AUTHENTICATION
   AND FIRESTORE CONNECTION
========================================================= */

/* =========================================================
   SERVICE ACCOUNT CACHE
========================================================= */

let serviceAccountCache = null;

let googleAccessTokenCache = {
  token: null,
  expiresAt: 0
};


/* =========================================================
   READ FIREBASE SERVICE ACCOUNT
========================================================= */

function getServiceAccount(env) {

  if (serviceAccountCache) {
    return serviceAccountCache;
  }

  const raw = env.FIREBASE_SERVICE_ACCOUNT;

  if (!raw) {
    throw new APIError(
      500,
      "FIREBASE_SERVICE_ACCOUNT secret is missing."
    );
  }

  let account;

  try {

    account = typeof raw === "string"
      ? JSON.parse(raw)
      : raw;

  } catch {

    throw new APIError(
      500,
      "Firebase service account JSON is invalid."
    );

  }

  if (
    !account.client_email ||
    !account.private_key
  ) {

    throw new APIError(
      500,
      "Firebase service account credentials are incomplete."
    );

  }

  if (
    account.project_id &&
    account.project_id !== CONFIG.FIREBASE_PROJECT_ID
  ) {

    throw new APIError(
      500,
      "Firebase service account project mismatch."
    );

  }

  serviceAccountCache = account;

  return account;

}


/* =========================================================
   BASE64URL ENCODING
========================================================= */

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


function stringToBase64Url(value) {

  const bytes = new TextEncoder().encode(value);

  return base64UrlEncode(bytes);

}


/* =========================================================
   IMPORT RSA PRIVATE KEY
========================================================= */

async function importPrivateKey(privateKeyPem) {

  const pem = privateKeyPem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");

  const binary = atob(pem);

  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {

    bytes[i] = binary.charCodeAt(i);

  }

  return crypto.subtle.importKey(
    "pkcs8",
    bytes.buffer,
    {
      name: "RSASSA-PKCS1-v1_5",
      hash: "SHA-256"
    },
    false,
    ["sign"]
  );

}


/* =========================================================
   CREATE GOOGLE SERVICE ACCOUNT JWT
========================================================= */

async function createGoogleJWT(env) {

  const account = getServiceAccount(env);

  const now = Math.floor(Date.now() / 1000);

  const header = {
    alg: "RS256",
    typ: "JWT"
  };

  const payload = {
    iss: account.client_email,

    scope:
      "https://www.googleapis.com/auth/datastore",

    aud:
      "https://oauth2.googleapis.com/token",

    iat: now,

    exp: now + 3600
  };

  const encodedHeader =
    stringToBase64Url(
      JSON.stringify(header)
    );

  const encodedPayload =
    stringToBase64Url(
      JSON.stringify(payload)
    );

  const unsignedToken =
    `${encodedHeader}.${encodedPayload}`;

  const privateKey = await importPrivateKey(
      account.private_key
  );

  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(unsignedToken)
  );

  const encodedSignature =
    base64UrlEncode(
      new Uint8Array(signature)
    );

  return (
    `${unsignedToken}.${encodedSignature}`
  );

}


/* =========================================================
   GET GOOGLE OAUTH ACCESS TOKEN
========================================================= */

async function getGoogleAccessToken(env) {

  const now = Date.now();

  if (
    googleAccessTokenCache.token &&
    googleAccessTokenCache.expiresAt > now + 60000
  ) {

    return googleAccessTokenCache.token;

  }

  const assertion = await createGoogleJWT(env);

  const response = await fetch(
    "https://oauth2.googleapis.com/token",
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/x-www-form-urlencoded"
      },

      body: new URLSearchParams({
        grant_type:
          "urn:ietf:params:oauth:grant-type:jwt-bearer",

        assertion
      })
    }
  );

  const data = await response.json();

  if (!response.ok || !data.access_token) {

    console.error(
      "Google OAuth error:",
      data.error || response.status
    );

    throw new APIError(
      502,
      "Unable to authenticate with Google services."
    );

  }

  googleAccessTokenCache = {
    token: data.access_token,

    expiresAt:
      now + Number(data.expires_in || 3600) * 1000
  };

  return data.access_token;

}


/* =========================================================
   FIRESTORE REQUEST
========================================================= */

async function firestoreRequest(
  env,
  url,
  options = {}
) {

  const accessToken =
    await getGoogleAccessToken(env);

  const headers = new Headers(
    options.headers || {}
  );

  headers.set(
    "Authorization",
    `Bearer ${accessToken}`
  );

  headers.set(
    "Content-Type",
    "application/json"
  );

  const response = await fetch(
    url,
    {
      ...options,
      headers
    }
  );

  const text = await response.text();

  let data = null;

  if (text) {

    try {

      data = JSON.parse(text);

    } catch {

      data = {
        raw: text
      };

    }

  }

  if (!response.ok) {

    console.error(
      "Firestore request failed:",
      response.status,
      data?.error?.status || "UNKNOWN"
    );

    if (response.status === 404) {

      throw new APIError(
        404,
        "Firestore document or resource not found."
      );

    }

    if (
      response.status === 409 ||
      response.status === 412
    ) {

      throw new APIError(
        409,
        "Database record changed. Please retry."
      );

    }

    if (
      response.status === 401 ||
      response.status === 403
    ) {

      throw new APIError(
        502,
        "Firestore authorization failed. Check service account permissions."
      );

    }

    throw new APIError(
      502,
      "Firestore database request failed."
    );

  }

  return data;

}


/* =========================================================
   FIRESTORE GET DOCUMENT
========================================================= */

async function firestoreGet(
  env,
  collection,
  documentId
) {

  const url =
    `${firestoreCollectionURL(collection)}/` +
    encodeURIComponent(documentId);

  try {

    const document = await firestoreRequest(
      env,
      url,
      {
        method: "GET"
      }
    );

    return {
      data: decodeFirestoreDocument(document),

      updateTime: document.updateTime,

      createTime: document.createTime
    };

  } catch (error) {

    if (
      error instanceof APIError &&
      error.status === 404
    ) {

      return null;

    }

    throw error;

  }

}


/* =========================================================
   FIRESTORE LIST COLLECTION
========================================================= */

async function firestoreList(
  env,
  collection,
  pageSize = 100
) {

  const size = Math.min(
    Math.max(Number(pageSize) || 100, 1),
    1000
  );

  const url =
    `${firestoreCollectionURL(collection)}` +
    `?pageSize=${size}`;

  const response = await firestoreRequest(
    env,
    url,
    {
      method: "GET"
    }
  );

  return (
    response.documents || []
  ).map(document => {

    const decoded =
      decodeFirestoreDocument(document);

    return {
      ...decoded,
      _updateTime: document.updateTime
    };

  });

}


/* =========================================================
   FIRESTORE GET ALL DOCUMENTS
========================================================= */

async function firestoreGetAll(
  env,
  collection
) {

  let documents = [];

  let nextPageToken = null;

  let pageCount = 0;

  do {

    const params = new URLSearchParams();

    params.set("pageSize", "1000");

    if (nextPageToken) {

      params.set(
        "pageToken",
        nextPageToken
      );

    }

    const url =
      `${firestoreCollectionURL(collection)}?${params}`;

    const response = await firestoreRequest(
      env,
      url,
      {
        method: "GET"
      }
    );

    const pageDocuments =
      response.documents || [];

    documents.push(
      ...pageDocuments.map(document => {

        const decoded =
          decodeFirestoreDocument(document);

        return {
          ...decoded,
          _updateTime: document.updateTime
        };

      })
    );

    nextPageToken =
      response.nextPageToken || null;

    pageCount++;

  } while (
    nextPageToken &&
    pageCount < 20
  );

  if (nextPageToken) {

    throw new APIError(
      500,
      "Firestore collection exceeds the supported retrieval limit."
    );

  }

  return documents;

}


/* =========================================================
   FIRESTORE COMMIT
========================================================= */

async function firestoreCommit(
  env,
  writes
) {

  if (!Array.isArray(writes) || writes.length === 0) {

    throw new APIError(
      400,
      "Firestore commit requires at least one write."
    );

  }

  const url =
    `https://firestore.googleapis.com/v1/` +
    `projects/${CONFIG.FIREBASE_PROJECT_ID}` +
    `/databases/(default)/documents:commit`;

  return firestoreRequest(
    env,
    url,
    {
      method: "POST",

      body: JSON.stringify({
        writes
      })
    }
  );

}


/* =========================================================
   FIRESTORE CREATE DOCUMENT
========================================================= */

async function firestoreCreate(
  env,
  collection,
  documentId,
  data
) {

  const name = firestoreDocumentName(
    collection,
    documentId
  );

  const write = {
    update: {
      name,
      fields: encodeFirestoreFields(data)
    },

    currentDocument: {
      exists: false
    }
  };

  await firestoreCommit(
    env,
    [write]
  );

  return {
    id: documentId,
    ...data
  };

}


/* =========================================================
   FIRESTORE UPDATE DOCUMENT
========================================================= */

async function firestoreUpdate(
  env,
  collection,
  documentId,
  data,
  updateTime
) {

  if (!updateTime) {

    throw new APIError(
      400,
      "Firestore update requires an updateTime precondition."
    );

  }

  const name = firestoreDocumentName(
    collection,
    documentId
  );

  const write = {
    update: {
      name,
      fields: encodeFirestoreFields(data)
    },

    updateMask: {
      fieldPaths: Object.keys(data)
    },

    currentDocument: {
      updateTime
    }
  };

  await firestoreCommit(
    env,
    [write]
  );

  return {
    id: documentId,
    ...data
  };

}


/* =========================================================
   FIRESTORE SAFE CREATE
========================================================= */

async function firestoreSafeCreate(
  env,
  collection,
  documentId,
  data
) {

  try {

    return await firestoreCreate(
      env,
      collection,
      documentId,
      data
    );

  } catch (error) {

    if (
      error instanceof APIError &&
      error.status === 409
    ) {

      throw new APIError(
        409,
        "This record already exists."
      );

    }

    throw error;

  }

}


/* =========================================================
   FIRESTORE UPDATE IF UNCHANGED
========================================================= */

async function firestoreUpdateIfUnchanged(
  env,
  collection,
  documentId,
  data,
  updateTime
) {

  return firestoreUpdate(
    env,
    collection,
    documentId,
    data,
    updateTime
  );

}


/* =========================================================
   FIRESTORE DELETE DOCUMENT
========================================================= */

async function firestoreDelete(
  env,
  collection,
  documentId,
  updateTime
) {

  if (!updateTime) {

    throw new APIError(
      400,
      "Firestore delete requires an updateTime precondition."
    );

  }

  const name = firestoreDocumentName(
    collection,
    documentId
  );

  await firestoreCommit(
    env,
    [
      {
        delete: name,

        currentDocument: {
          updateTime
        }
      }
    ]
  );

  return true;

}


/* =========================================================
   VERIFY FIREBASE ID TOKEN — CORRECTED
========================================================= */

async function verifyFirebaseIdToken(token) {

  if (!token || token.length < 20) {
    throw new APIError(
      401,
      "Invalid authentication token."
    );
  }

  const apiKey = CONFIG.FIREBASE_WEB_API_KEY;

  if (!apiKey) {
    throw new APIError(
      500,
      "Firebase Web API key is missing."
    );
  }

  const response = await fetch(
    "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" +
      encodeURIComponent(apiKey),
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

  let data;

  try {
    data = await response.json();
  } catch {
    throw new APIError(
      502,
      "Firebase authentication service returned an invalid response."
    );
  }

  if (!response.ok) {
    console.error(
      "Firebase token verification failed:",
      response.status,
      data.error?.message || "UNKNOWN"
    );

    throw new APIError(
      401,
      "Firebase authentication token is invalid or expired."
    );
  }

  const user = data.users?.[0];

  if (!user || !user.localId) {
    throw new APIError(
      401,
      "Firebase user could not be verified."
    );
  }

  return {
    uid: user.localId,

    email: normalizeEmail(user.email),

    emailVerified: user.emailVerified === true,

    phoneNumber: user.phoneNumber || null,

    provider: user.providerUserInfo?.[0]?.providerId || null
  };
}



/* =========================================================
   AUTHENTICATE REQUEST
========================================================= */

async function authenticateRequest(request) {

  const token = getBearerToken(request);

  return verifyFirebaseIdToken(token);

}


/* =========================================================
   GET MEMBER PROFILE
========================================================= */

async function getUserProfile(env, uid) {

  const result = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!result) {

    throw new APIError(
      404,
      "Member profile not found."
    );

  }

  return result;

}


/* =========================================================
   AUTHENTICATE MEMBER
========================================================= */

async function authenticateMember(request, env) {

  const identity =
    await authenticateRequest(request);

  const profileResult =
    await getUserProfile(env, identity.uid);

  const profile = profileResult.data;

  const status = String(
    profile.status ||
    profile.accountStatus ||
    "pending"
  ).toLowerCase();

  if (
    ["suspended", "blocked", "banned"].includes(status)
  ) {

    throw new APIError(
      403,
      "Your account is restricted."
    );

  }

  if (
    profile.uid &&
    profile.uid !== identity.uid
  ) {

    throw new APIError(
      403,
      "Member identity mismatch."
    );

  }

  return {
    ...identity,

    profile,

    uid: identity.uid,

    profileUpdateTime:
      profileResult.updateTime
  };

}


/* =========================================================
   AUTHENTICATE ADMINISTRATOR
========================================================= */

async function authenticateAdmin(request, env) {

  const identity =
    await authenticateRequest(request);

  if (
    normalizeEmail(identity.email) !==
    CONFIG.ADMIN_EMAIL
  ) {

    throw new APIError(
      403,
      "Administrator access denied."
    );

  }

  const profileResult =
    await getUserProfile(env, identity.uid);

  const profile = profileResult.data;

  if (
    String(profile.role || "").toLowerCase() !==
    "admin"
  ) {

    throw new APIError(
      403,
      "Administrator role is required."
    );

  }

  const status = String(
    profile.status ||
    profile.accountStatus ||
    "active"
  ).toLowerCase();

  if (
    ["suspended", "blocked", "banned"].includes(status)
  ) {

    throw new APIError(
      403,
      "Administrator account is restricted."
    );

  }

  return {
    ...identity,

    uid: identity.uid,

    profile,

    role: "admin"
  };

}


/* =========================================================
   PART 2 COMPLETE
   NEXT: PART 3/9 — BALANCES, TRANSACTIONS,
   FIRESTORE ATOMIC OPERATIONS
========================================================= *//* =========================================================
   PART 3/9 — BALANCES & FINANCIAL OPERATIONS
========================================================= */

/* =========================================================
   BALANCE HELPERS
========================================================= */

function getCashBalance(user) {
  const value = Number(user.cashBalance || 0);
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

function getPointsBalance(user) {
  const value = Number(
    user.entertainmentPoints ??
    user.pointsBalance ??
    0
  );

  return Number.isFinite(value) && value >= 0 ? value : 0;
}

function assertPositiveAmount(amount, label = "Amount") {
  const value = Number(amount);

  if (!Number.isFinite(value) || value <= 0) {
    throw new APIError(400, `${label} must be greater than zero.`);
  }

  return value;
}


/* =========================================================
   TRANSACTION RECORD
========================================================= */

async function createTransaction(env, data) {
  const transactionId = generateId();

  const transaction = {
    uid: data.uid,
    type: data.type,
    amount: Number(data.amount || 0),
    currency: data.currency || CONFIG.CURRENCY,
    status: data.status || "completed",
    description: safeString(data.description || "", 500),
    referenceId: data.referenceId || null,
    createdAt: nowISO()
  };

  await firestoreSafeCreate(
    env,
    CONFIG.COLLECTIONS.TRANSACTIONS,
    transactionId,
    transaction
  );

  return {
    id: transactionId,
    ...transaction
  };
}


/* =========================================================
   ATOMIC BALANCE CREDIT
========================================================= */

async function creditCashBalance(
  env,
  uid,
  amount,
  details = {}
) {
  amount = assertPositiveAmount(amount);

  const userResult = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!userResult) {
    throw new APIError(404, "Member account not found.");
  }

  const user = userResult.data;
  const currentBalance = getCashBalance(user);
  const newBalance = currentBalance + amount;

  const transactionId = generateId();
  const now = nowISO();

  const updatedUser = {
    ...user,
    cashBalance: newBalance,
    updatedAt: now
  };

  const transaction = {
    uid,
    type: details.type || "credit",
    amount,
    currency: CONFIG.CURRENCY,
    status: "completed",
    description: details.description || "Wallet credit",
    referenceId: details.referenceId || null,
    createdAt: now
  };

  await firestoreCommit(env, [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          uid
        ),
        fields: encodeFirestoreFields(updatedUser)
      },
      currentDocument: {
        updateTime: userResult.updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          transactionId
        ),
        fields: encodeFirestoreFields(transaction)
      },
      currentDocument: {
        exists: false
              }
    }
  ]);

  return {
    previousBalance: currentBalance,
    newBalance,
    creditedAmount: amount,
    transactionId
  };
}


/* =========================================================
   ATOMIC BALANCE DEBIT
========================================================= */

async function debitCashBalance(
  env,
  uid,
  amount,
  details = {}
) {
  amount = assertPositiveAmount(amount);

  const userResult = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!userResult) {
    throw new APIError(404, "Member account not found.");
  }

  const user = userResult.data;
  const currentBalance = getCashBalance(user);

  if (currentBalance < amount) {
    throw new APIError(400, "Insufficient wallet balance.");
  }

  const newBalance = currentBalance - amount;
  const transactionId = generateId();
  const now = nowISO();

  const updatedUser = {
    ...user,
    cashBalance: newBalance,
    updatedAt: now
  };

  const transaction = {
    uid,
    type: details.type || "debit",
    amount,
    currency: CONFIG.CURRENCY,
    status: "completed",
    description: details.description || "Wallet debit",
    referenceId: details.referenceId || null,
    createdAt: now
  };

  await firestoreCommit(env, [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          uid
        ),
        fields: encodeFirestoreFields(updatedUser)
      },
      currentDocument: {
        updateTime: userResult.updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          transactionId
        ),
        fields: encodeFirestoreFields(transaction)
      },
      currentDocument: {
        exists: false
      }
    }
  ]);

  return {
    previousBalance: currentBalance,
    newBalance,
    debitedAmount: amount,
    transactionId
  };
}


/* =========================================================
   ATOMIC POINTS CREDIT
========================================================= */

async function creditEntertainmentPoints(
  env,
  uid,
  points,
  details = {}
) {
  points = assertPositiveAmount(points, "Points");

  const userResult = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!userResult) {
    throw new APIError(404, "Member account not found.");
  }

  const user = userResult.data;
  const currentPoints = getPointsBalance(user);
  const newPoints = currentPoints + points;

  const transactionId = generateId();
  const now = nowISO();

  const updatedUser = {
    ...user,
    entertainmentPoints: newPoints,
    updatedAt: now
  };

  const transaction = {
    uid,
    type: details.type || "points_reward",
    amount: points,
    currency: CONFIG.POINTS_CURRENCY,
    status: "completed",
    description: details.description || "Entertainment points reward",
    referenceId: details.referenceId || null,
    createdAt: now
  };

  await firestoreCommit(env, [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          uid
        ),
        fields: encodeFirestoreFields(updatedUser)
      },
      currentDocument: {
        updateTime: userResult.updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          transactionId
        ),
        fields: encodeFirestoreFields(transaction)
      },
      currentDocument: {
        exists: false
      }
    }
  ]);

  return {
    previousPoints: currentPoints,
    newPoints,
    creditedPoints: points,
    transactionId
  };
}


/* =========================================================
   ATOMIC REFUND
========================================================= */

async function refundCashBalance(
  env,
  uid,
  amount,
  referenceId,
  description = "Refund"
) {
  amount = assertPositiveAmount(amount);

  const userResult = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!userResult) {
    throw new APIError(404, "Member account not found.");
  }

  const user = userResult.data;
  const newBalance = getCashBalance(user) + amount;
  const transactionId = generateId();
  const now = nowISO();

  const updatedUser = {
    ...user,
    cashBalance: newBalance,
    updatedAt: now
  };

  const transaction = {
    uid,
    type: "refund",
    amount,
    currency: CONFIG.CURRENCY,
    status: "completed",
    description,
    referenceId: referenceId || null,
    createdAt: now
  };

  await firestoreCommit(env, [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          uid
        ),
        fields: encodeFirestoreFields(updatedUser)
      },
      currentDocument: {
        updateTime: userResult.updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          transactionId
        ),
        fields: encodeFirestoreFields(transaction)
      },
      currentDocument: {
        exists: false
      }
    }
  ]);

  return {
    refundedAmount: amount,
    newBalance,
    transactionId
  };
}


/* =========================================================
   CHECK MEMBER ACCOUNT ELIGIBILITY
========================================================= */

function assertMemberCanTransact(user) {
  const status = String(
    user.status ||
    user.accountStatus ||
    "pending"
  ).toLowerCase();

  if (status !== "active") {
    throw new APIError(
      403,
      "Your account must be active to perform this operation."
    );
  }

  if (
    user.paymentStatus !== "approved" ||
    user.registrationStatus !== "approved"
  ) {
    throw new APIError(
      403,
      "Your registration payment has not been approved."
    );
  }
}


/* =========================================================
   REFERRAL CODE GENERATOR
========================================================= */

function generateReferralCode() {
  const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

  let code = "GT";

  const randomValues = crypto.getRandomValues(
    new Uint8Array(10)
  );

  for (const value of randomValues) {
    code += characters[value % characters.length];
  }

  return code;
}


/* =========================================================
   REFERRAL CODE VALIDATION
========================================================= */

function validateReferralCode(code) {
  const normalized = String(code || "")
    .trim()
    .toUpperCase();

  if (!/^GT[A-Z0-9]{10}$/.test(normalized)) {
    throw new APIError(
      400,
      "Invalid referral code."
    );
  }

  return normalized;
}


/* =========================================================
   GET REFERRAL OWNER
========================================================= */

async function getReferralOwner(env, referralCode) {
  const code = validateReferralCode(referralCode);

  const result = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.REFERRAL_CODES,
    code
  );

  if (!result) {
    throw new APIError(
      404,
      "Referral code not found."
    );
  }

  const ownerUid = result.data.uid;

  if (!ownerUid) {
    throw new APIError(
      500,
      "Referral code has no valid owner."
    );
  }

  return {
    uid: ownerUid,
    code
  };
}


/* =========================================================
   REFERRAL LEVEL HELPERS
========================================================= */

function getReferralCommission(level) {
  return Number(
    CONFIG.REFERRAL_COMMISSIONS[level] || 0
  );
}


/* =========================================================
   UNIQUE TRANSACTION REFERENCE
========================================================= */

function generateTransactionReference(prefix = "GT") {
  const randomPart = generateId()
    .replace(/-/g, "")
    .slice(0, 16)
    .toUpperCase();

  return `${prefix}-${Date.now()}-${randomPart}`;
}


/* =========================================================
   PART 3 COMPLETE
   NEXT: PART 4/9 — MEMBER REGISTRATION,
   PROFILE AND DASHBOARD
========================================================= *//* =========================================================
   PART 4 — MEMBER OPERATIONS
   Registration, profile, dashboard, payments,
   referrals, deposits, withdrawals and notifications
========================================================= */

/* =========================================================
   1. MEMBER REGISTRATION
========================================================= */

async function registerMember(request, env) {
  const identity = await authenticateMember(request, env);
  const body = await readJSON(request);

  const uid = identity.uid;
  const email = String(body.email || identity.email || "")
    .trim()
    .toLowerCase();

  const fullName = String(
    body.fullName || body.name || ""
  ).trim();

  const phone = String(body.phone || "")
    .trim()
    .replace(/\s+/g, "");

  const suppliedReferralCode = String(
    body.referralCode || body.sponsorCode || ""
  ).trim().toUpperCase();

  if (!fullName || fullName.length < 2) {
    throw new APIError("Please enter your full name.", 400);
  }

  if (!email) {
    throw new APIError("A valid email address is required.", 400);
  }

  if (
    identity.email &&
    identity.email.toLowerCase() !== email
  ) {
    throw new APIError(
      "The submitted email does not match your authenticated account.",
      403
    );
  }

  if (!phone) {
    throw new APIError("A phone number is required.", 400);
  }

  const existingProfile = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (existingProfile) {
    throw new APIError(
      "This account is already registered.",
      409
    );
  }

  let sponsorUid = null;
  let sponsorProfile = null;

  if (suppliedReferralCode) {
    const referralOwner = await getReferralOwner(
      env,
      suppliedReferralCode
    );

    if (!referralOwner) {
      throw new APIError(
        "The referral code is invalid.",
        400
      );
    }

    sponsorUid = referralOwner.uid;

    if (sponsorUid === uid) {
      throw new APIError(
        "You cannot use your own referral code.",
        400
      );
    }

    sponsorProfile = await firestoreGet(
      env,
      CONFIG.COLLECTIONS.USERS,
      sponsorUid
    );

    if (!sponsorProfile) {
      throw new APIError(
        "The referral account could not be found.",
        400
      );
    }

    if (
      sponsorProfile.status === "suspended" ||
      sponsorProfile.status === "blocked" ||
      sponsorProfile.status === "banned"
    ) {
      throw new APIError(
        "This referral account cannot be used.",
        400
      );
    }
  }

  const referralCode = await generateReferralCode(env);

  const now = new Date().toISOString();

  const profile = {
    uid,
    fullName,
    name: fullName,
    email,
    phone,

    role: "member",

    status: "pending",
    accountStatus: "pending",

    registrationStatus: "pending",
    paymentStatus: "pending",

    registrationFee: CONFIG.REGISTRATION_FEE,

    cashBalance: 0,
    entertainmentPoints: 0,
    pointsBalance: 0,

    referralCode,
    sponsorUid,
    sponsorCode: suppliedReferralCode || null,

    createdAt: now,
    updatedAt: now
  };

  const referralCodeDocument = {
    uid,
    code: referralCode,
    createdAt: now
  };

  const writes = [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          uid
        ),
        fields: encodeFirestoreFields(profile)
      },
      currentDocument: {
        exists: false
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.REFERRAL_CODES,
          referralCode
        ),
        fields: encodeFirestoreFields(
          referralCodeDocument
        )
      },
      currentDocument: {
        exists: false
      }
    }
  ];

  if (sponsorUid) {
    const referralId = `${sponsorUid}_${uid}`;

    const referralRecord = {
      sponsorUid,
      referredUid: uid,
      referralCode: suppliedReferralCode,
      status: "pending",
      commissionStatus: "pending",
      createdAt: now,
      updatedAt: now
    };

    writes.push({
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.REFERRALS,
          referralId
        ),
        fields: encodeFirestoreFields(referralRecord)
      },
      currentDocument: {
        exists: false
      }
    });
  }

  await firestoreCommit(env, writes);

  return successResponse({
    message: "Registration completed. Payment approval is required.",
    uid,
    referralCode,
    registrationFee: CONFIG.REGISTRATION_FEE,
    registrationStatus: "pending",
    paymentStatus: "pending",
    status: "pending"
  }, 201);
}


/* =========================================================
   2. GET MEMBER PROFILE
========================================================= */

async function getMemberProfile(request, env) {
  const auth = await authenticateMember(request, env);
  const profile = auth.profile;

  return successResponse({
    profile: {
      uid: auth.uid,
      fullName: profile.fullName || profile.name || "",
      name: profile.name || profile.fullName || "",
      email: profile.email || auth.email || "",
      phone: profile.phone || "",

      role: profile.role || "member",
      status: profile.status || "pending",

      registrationStatus:
        profile.registrationStatus || "pending",

      paymentStatus:
        profile.paymentStatus || "pending",

      referralCode: profile.referralCode || "",
      sponsorCode: profile.sponsorCode || "",

      cashBalance: getCashBalance(profile),
      entertainmentPoints: getPointsBalance(profile),

      createdAt: profile.createdAt || null,
      updatedAt: profile.updatedAt || null
    }
  });
}


/* =========================================================
   3. UPDATE MEMBER PROFILE
========================================================= */

async function updateMemberProfile(request, env) {
  const auth = await authenticateMember(request, env);
  const body = await readJSON(request);

  const allowedFields = {};

  if (body.fullName !== undefined || body.name !== undefined) {
    const fullName = String(
      body.fullName || body.name || ""
    ).trim();

    if (fullName.length < 2 || fullName.length > 100) {
      throw new APIError(
        "The name must contain between 2 and 100 characters.",
        400
      );
    }

    allowedFields.fullName = fullName;
    allowedFields.name = fullName;
  }

  if (body.phone !== undefined) {
    const phone = String(body.phone || "")
      .trim()
      .replace(/\s+/g, "");

    if (phone.length < 7 || phone.length > 20) {
      throw new APIError(
        "Please enter a valid phone number.",
        400
      );
    }

    allowedFields.phone = phone;
  }

  if (Object.keys(allowedFields).length === 0) {
    throw new APIError(
      "No valid profile information was provided.",
      400
    );
  }

  allowedFields.updatedAt = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.USERS,
    auth.uid,
    allowedFields,
    auth.profileUpdateTime
  );

  return successResponse({
    message: "Profile updated successfully.",
    updatedFields: Object.keys(allowedFields)
  });
}


/* =========================================================
   4. MEMBER DASHBOARD
========================================================= */

async function getMemberDashboard(request, env) {
  const auth = await authenticateMember(request, env);
  const profile = auth.profile;
  const uid = auth.uid;

  const [
    allReferrals,
    allCommissions,
    allTransactions,
    allNotifications
  ] = await Promise.all([
    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.REFERRALS
    ),
    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS
    ),
    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.TRANSACTIONS
    ),
    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.NOTIFICATIONS
    )
  ]);

  const referrals = allReferrals.filter(
    item => item.sponsorUid === uid
  );

  const commissions = allCommissions.filter(
    item =>
      item.referrerUid === uid ||
      item.sponsorUid === uid
  );

  const transactions = allTransactions
    .filter(item => item.uid === uid)
    .sort(sortNewest)
    .slice(0, 10);

  const notifications = allNotifications
    .filter(item =>
      item.uid === uid ||
      item.targetUid === uid ||
      item.audience === "all"
    )
    .sort(sortNewest)
    .slice(0, 10);

  const referralEarnings = commissions.reduce(
    (total, item) => {
      if (item.status === "approved" || item.status === "paid") {
        return total + Number(item.amount || 0);
      }

      return total;
    },
    0
  );

  const today = new Date().toISOString().slice(0, 10);

  const tasksToday = transactions.filter(item =>
    item.type === "task_reward" &&
    String(item.createdAt || "").slice(0, 10) === today
  ).length;

  return successResponse({
    user: {
      uid,
      fullName: profile.fullName || profile.name || "",
      email: profile.email || auth.email || "",
      phone: profile.phone || "",
      role: profile.role || "member",
      status: profile.status || "pending",
      registrationStatus:
        profile.registrationStatus || "pending",
      paymentStatus:
        profile.paymentStatus || "pending",
      referralCode: profile.referralCode || ""
    },

    balances: {
      cashBalance: getCashBalance(profile),
      entertainmentPoints: getPointsBalance(profile),
      referralEarnings
    },

    referrals: {
      total: referrals.length,
      active: referrals.filter(
        item => item.status === "active"
      ).length,
      pending: referrals.filter(
        item => item.status === "pending"
      ).length
    },

    tasks: {
      completedToday: tasksToday,
      dailyLimit: CONFIG.DAILY_TASK_LIMIT,
      rewardPerTask: CONFIG.TASK_REWARD_POINTS
    },

    commissions: commissions
      .sort(sortNewest)
      .slice(0, 10),

    recentTransactions: transactions,
    notifications
  });
}


/* =========================================================
   5. SUBMIT REGISTRATION PAYMENT
========================================================= */

async function submitRegistrationPayment(request, env) {
  const auth = await authenticateMember(request, env);
  const body = await readJSON(request);

  const profile = auth.profile;

  if (
    profile.paymentStatus === "approved" &&
    profile.registrationStatus === "approved"
  ) {
    throw new APIError(
      "Your registration payment has already been approved.",
      409
    );
  }

  const method = String(body.method || "").trim();
  const reference = String(
    body.reference || body.transactionReference || ""
  ).trim();

  const amount = Number(
    body.amount || CONFIG.REGISTRATION_FEE
  );

  if (!CONFIG.PAYMENT_METHODS.includes(method)) {
    throw new APIError(
      "The selected payment method is not supported.",
      400
    );
  }

  if (amount !== CONFIG.REGISTRATION_FEE) {
    throw new APIError(
      `The registration fee must be ${CONFIG.REGISTRATION_FEE} FC.`,
      400
    );
  }

  if (!reference || reference.length < 3) {
    throw new APIError(
      "A valid payment reference is required.",
      400
    );
  }

  const existingPayments = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS
  );

  const alreadyPending = existingPayments.some(item =>
    item.uid === auth.uid &&
    item.status === "pending"
  );

  if (alreadyPending) {
    throw new APIError(
      "You already have a registration payment awaiting review.",
      409
    );
  }

  const paymentId = crypto.randomUUID();
  const now = new Date().toISOString();

  const payment = {
    uid: auth.uid,
    userId: auth.uid,
    fullName: profile.fullName || profile.name || "",
    email: profile.email || auth.email || "",

    amount,
    currency: "FC",
    method,
    reference,

    status: "pending",
    type: "registration",

    createdAt: now,
    updatedAt: now
  };

  await firestoreSafeCreate(
    env,
    CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,
    paymentId,
    payment
  );

  return successResponse({
    message: "Registration payment submitted for review.",
    paymentId,
    amount,
    status: "pending"
  }, 201);
}


/* =========================================================
   6. MEMBER REFERRALS
========================================================= */

async function getMemberReferrals(request, env) {
  const auth = await authenticateMember(request, env);

  const [
    allReferrals,
    allCommissions
  ] = await Promise.all([
    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.REFERRALS
    ),
    firestoreGetAll(
      env,
      CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS
    )
  ]);

  const referrals = allReferrals
    .filter(item => item.sponsorUid === auth.uid)
    .sort(sortNewest);

  const commissions = allCommissions
    .filter(item =>
      item.referrerUid === auth.uid ||
      item.sponsorUid === auth.uid
    )
    .sort(sortNewest);

  return successResponse({
    referralCode: auth.profile.referralCode || "",
    referrals,
    commissions,
    totals: {
      referrals: referrals.length,
      active: referrals.filter(
        item => item.status === "active"
      ).length,
      pending: referrals.filter(
        item => item.status === "pending"
      ).length,
      earned: commissions.reduce(
                 (sum, item) =>
          ["approved", "paid"].includes(item.status)
            ? sum + Number(item.amount || 0)
            : sum,
        0
      )
    }
  });
}


/* =========================================================
   7. CREATE DEPOSIT REQUEST
========================================================= */

async function createDepositRequest(request, env) {
  const auth = await authenticateMember(request, env);
  const body = await readJSON(request);

  assertMemberCanTransact(auth.profile);

  const amount = assertPositiveAmount(body.amount);
  const method = String(body.method || "").trim();
  const reference = String(
    body.reference || body.transactionReference || ""
  ).trim();

  if (!CONFIG.PAYMENT_METHODS.includes(method)) {
    throw new APIError(
      "The selected deposit method is not supported.",
      400
    );
  }

  if (!reference || reference.length < 3) {
    throw new APIError(
      "A valid transaction reference is required.",
      400
    );
  }

  const depositId = crypto.randomUUID();
  const now = new Date().toISOString();

  const deposit = {
    uid: auth.uid,
    userId: auth.uid,
    amount,
    currency: "FC",
    method,
    reference,
    status: "pending",
    createdAt: now,
    updatedAt: now
  };

  await firestoreSafeCreate(
    env,
    CONFIG.COLLECTIONS.DEPOSITS,
    depositId,
    deposit
  );

  return successResponse({
    message: "Deposit request submitted for admin review.",
    depositId,
    amount,
    status: "pending"
  }, 201);
}


/* =========================================================
   8. GET MEMBER DEPOSITS
========================================================= */

async function getMemberDeposits(request, env) {
  const auth = await authenticateMember(request, env);

  const allDeposits = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.DEPOSITS
  );

  const deposits = allDeposits
    .filter(item => item.uid === auth.uid)
    .sort(sortNewest);

  return successResponse({
    deposits,
    total: deposits.length
  });
}


/* =========================================================
   9. CREATE WITHDRAWAL REQUEST
========================================================= */

async function createWithdrawalRequest(request, env) {
  const auth = await authenticateMember(request, env);
  const body = await readJSON(request);

  assertMemberCanTransact(auth.profile);

  const amount = assertPositiveAmount(body.amount);

  if (amount < CONFIG.MIN_WITHDRAWAL) {
    throw new APIError(
      `The minimum withdrawal is ${CONFIG.MIN_WITHDRAWAL} FC.`,
      400
    );
  }

  const method = String(body.method || "").trim();

  if (!CONFIG.PAYMENT_METHODS.includes(method)) {
    throw new APIError(
      "The selected withdrawal method is not supported.",
      400
    );
  }

  const accountName = String(
    body.accountName || body.name || ""
  ).trim();

  const accountNumber = String(
    body.accountNumber || body.phone || ""
  ).trim();

  if (!accountName || !accountNumber) {
    throw new APIError(
      "The account holder name and account number are required.",
      400
    );
  }

  const withdrawalId = crypto.randomUUID();
  const transactionId = crypto.randomUUID();
  const now = new Date().toISOString();

  const withdrawal = {
    uid: auth.uid,
    userId: auth.uid,
    amount,
    currency: "FC",
    method,
    accountName,
    accountNumber,
    status: "pending",
    createdAt: now,
    updatedAt: now
  };

  const transaction = {
    uid: auth.uid,
    type: "withdrawal_request",
    direction: "debit",
    amount,
    currency: "FC",
    status: "pending",
    description: "Withdrawal request",
    referenceId: withdrawalId,
    createdAt: now
  };

  const currentBalance = getCashBalance(auth.profile);

  if (currentBalance < amount) {
    throw new APIError(
      "Insufficient wallet balance.",
      400
    );
  }

  const newBalance = currentBalance - amount;

  const updatedProfile = {
    cashBalance: newBalance,
    updatedAt: now
  };

  const writes = [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          auth.uid
        ),
        fields: encodeFirestoreFields(updatedProfile)
      },
      updateMask: {
        fieldPaths: ["cashBalance", "updatedAt"]
      },
      currentDocument: {
        updateTime: auth.profileUpdateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.WITHDRAWALS,
          withdrawalId
        ),
        fields: encodeFirestoreFields(withdrawal)
      },
      currentDocument: {
        exists: false
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          transactionId
        ),
        fields: encodeFirestoreFields(transaction)
      },
      currentDocument: {
        exists: false
      }
    }
  ];

  await firestoreCommit(env, writes);

  return successResponse({
    message: "Withdrawal request submitted successfully.",
    withdrawalId,
    amount,
    remainingBalance: newBalance,
    status: "pending",
    note: "The transfer is processed manually after admin approval."
  }, 201);
}


/* =========================================================
   10. GET MEMBER WITHDRAWALS
========================================================= */

async function getMemberWithdrawals(request, env) {
  const auth = await authenticateMember(request, env);

  const allWithdrawals = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS
  );

  const withdrawals = allWithdrawals
    .filter(item => item.uid === auth.uid)
    .sort(sortNewest);

  return successResponse({
    withdrawals,
    total: withdrawals.length
  });
}


/* =========================================================
   11. GET MEMBER TRANSACTIONS
========================================================= */

async function getMemberTransactions(request, env) {
  const auth = await authenticateMember(request, env);

  const allTransactions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TRANSACTIONS
  );

  const transactions = allTransactions
    .filter(item => item.uid === auth.uid)
    .sort(sortNewest);

  return successResponse({
    transactions,
    total: transactions.length
  });
}


/* =========================================================
   12. GET MEMBER NOTIFICATIONS
========================================================= */

async function getMemberNotifications(request, env) {
  const auth = await authenticateMember(request, env);

  const allNotifications = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS
  );

  const notifications = allNotifications
    .filter(item =>
      item.uid === auth.uid ||
      item.targetUid === auth.uid ||
      item.audience === "all"
    )
    .sort(sortNewest);

  return successResponse({
    notifications,
    total: notifications.length,
    unread: notifications.filter(
      item => item.read !== true
    ).length
  });
}


/* =========================================================
   13. MARK NOTIFICATION AS READ
========================================================= */

async function markNotificationAsRead(
  request,
  env,
  notificationId
) {
  const auth = await authenticateMember(request, env);

  if (!notificationId) {
    throw new APIError(
      "Notification ID is required.",
      400
    );
  }

  const notification = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS,
    notificationId
  );

  if (!notification) {
    throw new APIError(
      "Notification not found.",
      404
    );
  }

  const belongsToMember =
    notification.uid === auth.uid ||
    notification.targetUid === auth.uid ||
    notification.audience === "all";

  if (!belongsToMember) {
    throw new APIError(
      "You cannot access this notification.",
      403
    );
  }

  const notificationDocument = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS,
    notificationId
  );

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS,
    notificationId,
    {
      read: true,
      readAt: new Date().toISOString()
    },
    notificationDocument._updateTime
  );

  return successResponse({
    message: "Notification marked as read."
  });
}


/* =========================================================
   END OF PART 4
   NEXT: PART 5 — ADMIN DASHBOARD AND USER MANAGEMENT
========================================================= *//* =========================================================
   PART 5 — ADMIN DASHBOARD AND USER MANAGEMENT
========================================================= */


/* =========================================================
   1. CREATE ADMIN ACTIVITY LOG
========================================================= */

async function createAdminLog(
  env,
  adminUid,
  action,
  targetUid = null,
  details = {}
) {
  const logId = crypto.randomUUID();
  const now = new Date().toISOString();

  const log = {
    adminUid,
    action,
    targetUid,
    details,
    createdAt: now
  };

  await firestoreSafeCreate(
    env,
    CONFIG.COLLECTIONS.ADMIN_LOGS,
    logId,
    log
  );

  return logId;
}


/* =========================================================
   2. GET ADMIN DASHBOARD STATISTICS
========================================================= */

async function getAdminDashboard(request, env) {
  const admin = await authenticateAdmin(request, env);

  const [
    users,
    registrationPayments,
    deposits,
    withdrawals,
    referrals,
    commissions,
    transactions,
    notifications
  ] = await Promise.all([
    firestoreGetAll(env, CONFIG.COLLECTIONS.USERS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.DEPOSITS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.WITHDRAWALS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.REFERRALS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.TRANSACTIONS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.NOTIFICATIONS)
  ]);

  const activeUsers = users.filter(
    user => user.status === "active"
  );

  const pendingUsers = users.filter(
    user =>
      user.status === "pending" ||
      user.registrationStatus === "pending"
  );

  const suspendedUsers = users.filter(
    user =>
      user.status === "suspended" ||
      user.status === "blocked" ||
      user.status === "banned"
  );

  const approvedRegistrationPayments =
    registrationPayments.filter(
      item => item.status === "approved"
    );

  const pendingRegistrationPayments =
    registrationPayments.filter(
      item => item.status === "pending"
    );

  const pendingDeposits = deposits.filter(
    item => item.status === "pending"
  );

  const approvedDeposits = deposits.filter(
    item => item.status === "approved"
  );

  const pendingWithdrawals = withdrawals.filter(
    item => item.status === "pending"
  );

  const paidWithdrawals = withdrawals.filter(
    item => item.status === "paid"
  );

  const totalApprovedDeposits = approvedDeposits.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );

  const totalPaidWithdrawals = paidWithdrawals.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );

  const totalRegistrationRevenue =
    approvedRegistrationPayments.reduce(
      (sum, item) => sum + Number(item.amount || 0),
      0
    );

  const recentUsers = [...users]
    .sort(sortNewest)
    .slice(0, 10);

  const recentTransactions = [...transactions]
    .sort(sortNewest)
    .slice(0, 10);

  return successResponse({
    admin: {
      uid: admin.uid,
      email: admin.email
    },

    statistics: {
      totalUsers: users.length,
      activeUsers: activeUsers.length,
      pendingUsers: pendingUsers.length,
      suspendedUsers: suspendedUsers.length,

      totalReferrals: referrals.length,
      totalCommissions: commissions.length,

      totalRegistrationPayments:
        registrationPayments.length,

      pendingRegistrationPayments:
        pendingRegistrationPayments.length,

      approvedRegistrationPayments:
        approvedRegistrationPayments.length,

      pendingDeposits: pendingDeposits.length,
      approvedDeposits: approvedDeposits.length,

      pendingWithdrawals: pendingWithdrawals.length,
      paidWithdrawals: paidWithdrawals.length,

      totalTransactions: transactions.length,
      totalNotifications: notifications.length,

      totalRegistrationRevenue,
      totalApprovedDeposits,
      totalPaidWithdrawals
    },

    recentUsers,
    recentTransactions
  });
}


/* =========================================================
   3. GET ALL USERS
========================================================= */

async function getAdminUsers(request, env) {
  await authenticateAdmin(request, env);

  const users = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.USERS
  );

  users.sort(sortNewest);

  return successResponse({
    users,
    total: users.length
  });
}


/* =========================================================
   4. GET USER DETAILS
========================================================= */

async function getAdminUserDetails(
  request,
  env,
  targetUid
) {
  const admin = await authenticateAdmin(request, env);

  if (!targetUid) {
    throw new APIError(
      "User ID is required.",
      400
    );
  }

  const [
    user,
    referrals,
    commissions,
    transactions,
    registrationPayments,
    deposits,
    withdrawals
  ] = await Promise.all([
    firestoreGet(env, CONFIG.COLLECTIONS.USERS, targetUid),
    firestoreGetAll(env, CONFIG.COLLECTIONS.REFERRALS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.TRANSACTIONS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.DEPOSITS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.WITHDRAWALS)
  ]);

  if (!user) {
    throw new APIError(
      "User not found.",
      404
    );
  }

  return successResponse({
    user: {
      ...user,
      uid: targetUid
    },

    referrals: referrals.filter(
      item =>
        item.sponsorUid === targetUid ||
        item.referredUid === targetUid
    ),

    commissions: commissions.filter(
      item =>
        item.referrerUid === targetUid ||
        item.sponsorUid === targetUid ||
        item.referredUid === targetUid
    ),

    transactions: transactions.filter(
      item => item.uid === targetUid
    ).sort(sortNewest),

    registrationPayments: registrationPayments.filter(
      item => item.uid === targetUid
    ).sort(sortNewest),

    deposits: deposits.filter(
      item => item.uid === targetUid
    ).sort(sortNewest),

    withdrawals: withdrawals.filter(
      item => item.uid === targetUid
    ).sort(sortNewest),

    requestedBy: admin.email
  });
}


/* =========================================================
   5. UPDATE USER ACCOUNT STATUS
========================================================= */

async function updateUserStatus(
  request,
  env,
  targetUid
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  if (!targetUid) {
    throw new APIError(
      "User ID is required.",
      400
    );
  }

  if (targetUid === admin.uid) {
    throw new APIError(
      "You cannot change your own administrator account status.",
      403
    );
  }

  const allowedStatuses = [
    "active",
    "suspended",
    "blocked",
    "banned"
  ];

  const status = String(body.status || "")
    .trim()
    .toLowerCase();

  if (!allowedStatuses.includes(status)) {
    throw new APIError(
      "Invalid account status.",
      400
    );
  }

  const user = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    targetUid
  );

  if (!user) {
    throw new APIError(
      "User not found.",
      404
    );
  }

  if (
    status === "active" &&
    (
      user.paymentStatus !== "approved" ||
      user.registrationStatus !== "approved"
    )
  ) {
    throw new APIError(
      "The user must have an approved registration payment before activation.",
      400
    );
  }

  const now = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.USERS,
    targetUid,
    {
      status,
      accountStatus: status,
      updatedAt: now
    },
    user._updateTime
  );

  await createAdminLog(
    env,
    admin.uid,
    "USER_STATUS_UPDATED",
    targetUid,
    {
      previousStatus: user.status || "unknown",
      newStatus: status
    }
  );

  return successResponse({
    message: "User account status updated.",
    uid: targetUid,
    status
  });
}


/* =========================================================
   6. UPDATE USER PROFILE INFORMATION
========================================================= */

async function updateAdminUser(
  request,
  env,
  targetUid
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  if (!targetUid) {
    throw new APIError(
      "User ID is required.",
      400
    );
  }

  const user = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    targetUid
  );

  if (!user) {
    throw new APIError(
      "User not found.",
      404
    );
  }

  const updates = {};

  if (body.fullName !== undefined || body.name !== undefined) {
    const fullName = String(
      body.fullName || body.name || ""
    ).trim();

    if (fullName.length < 2 || fullName.length > 100) {
      throw new APIError(
        "Invalid user name.",
        400
      );
    }

    updates.fullName = fullName;
    updates.name = fullName;
  }

  if (body.phone !== undefined) {
    const phone = String(body.phone || "")
      .trim()
      .replace(/\s+/g, "");

    if (phone.length < 7 || phone.length > 20) {
      throw new APIError(
        "Invalid phone number.",
        400
      );
    }

    updates.phone = phone;
  }

  if (body.role !== undefined) {
    const role = String(body.role).trim().toLowerCase();

    if (role !== "member") {
      throw new APIError(
        "Administrator roles cannot be assigned through this endpoint.",
        403
      );
    }

    updates.role = "member";
  }

  if (Object.keys(updates).length === 0) {
    throw new APIError(
      "No supported user fields were provided.",
      400
    );
  }

  updates.updatedAt = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.USERS,
    targetUid,
    updates,
    user._updateTime
  );

  await createAdminLog(
    env,
    admin.uid,
    "USER_PROFILE_UPDATED",
    targetUid,
    {
      fields: Object.keys(updates)
    }
  );

  return successResponse({
    message: "User information updated.",
    uid: targetUid,
    updatedFields: Object.keys(updates)
  });
}


/* =========================================================
   7. GET ADMIN ACTIVITY LOGS
========================================================= */

async function getAdminActivityLogs(request, env) {
  await authenticateAdmin(request, env);

  const logs = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.ADMIN_LOGS
  );

  logs.sort(sortNewest);

  return successResponse({
    logs: logs.slice(0, 500),
    total: logs.length
  });
}


/* =========================================================
   8. GET ALL REFERRALS
========================================================= */

async function getAdminReferrals(request, env) {
  await authenticateAdmin(request, env);

  const [
    referrals,
    commissions
  ] = await Promise.all([
    firestoreGetAll(env, CONFIG.COLLECTIONS.REFERRALS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS)
  ]);

  referrals.sort(sortNewest);
  commissions.sort(sortNewest);

  return successResponse({
    referrals,
    commissions,
    totals: {
      referrals: referrals.length,
      commissions: commissions.length,

      approvedCommissions: commissions.filter(
        item =>
          item.status === "approved" ||
          item.status === "paid"
      ).length,

      pendingCommissions: commissions.filter(
        item => item.status === "pending"
      ).length
    }
  });
}


/* =========================================================
   9. GET ADMIN TRANSACTIONS
========================================================= */

async function getAdminTransactions(request, env) {
  await authenticateAdmin(request, env);

  const transactions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TRANSACTIONS
  );

  transactions.sort(sortNewest);

  return successResponse({
    transactions,
    total: transactions.length
  });
}


/* =========================================================
   10. GET ADMIN NOTIFICATIONS
========================================================= */

async function getAdminNotifications(request, env) {
  await authenticateAdmin(request, env);

  const notifications = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS
  );

  notifications.sort(sortNewest);

  return successResponse({
    notifications,
    total: notifications.length
  });
}


/* =========================================================
   END OF PART 5
   PART 6 — REGISTRATION APPROVAL, DEPOSITS
   AND REFERRAL COMMISSIONS
========================================================= *//* =========================================================
   PART 6 — REGISTRATION APPROVAL, DEPOSITS
   AND REFERRAL COMMISSIONS
========================================================= */


/* =========================================================
   1. AWARD ONE REFERRAL COMMISSION
========================================================= */

async function awardReferralCommission(
     env,
  referredUid,
  recipientUid,
  level,
  amount
) {
  if (!recipientUid || amount <= 0) {
    return false;
  }

  const commissionId =
    `${referredUid}_L${level}_${recipientUid}`;

  const existingCommission = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS,
    commissionId
  );

  if (existingCommission) {
    return false;
  }

  const recipient = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    recipientUid
  );

  if (!recipient || recipient.status !== "active") {
    return false;
  }

  const recipientUpdateTime = recipient._updateTime;

  if (!recipientUpdateTime) {
    throw new APIError(
      "Unable to verify referral account version.",
      409
    );
  }

  const now = new Date().toISOString();

  const currentBalance = getCashBalance(recipient);
  const newBalance = currentBalance + amount;

  const commission = {
    uid: recipientUid,
    referrerUid: recipientUid,
    sponsorUid: recipientUid,
    referredUid,
    level,
    amount,
    currency: "FC",
    status: "approved",
    createdAt: now,
    updatedAt: now
  };

  const transactionId = `referral_${commissionId}`;

  const transaction = {
    uid: recipientUid,
    type: "referral_commission",
    direction: "credit",
    amount,
    currency: "FC",
    status: "completed",
    description: `Level ${level} referral commission`,
    referenceId: commissionId,
    createdAt: now
  };

  const writes = [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          recipientUid
        ),
        fields: encodeFirestoreFields({
          cashBalance: newBalance,
          updatedAt: now
        })
      },
      updateMask: {
        fieldPaths: ["cashBalance", "updatedAt"]
      },
      currentDocument: {
        updateTime: recipientUpdateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.REFERRAL_COMMISSIONS,
          commissionId
        ),
        fields: encodeFirestoreFields(commission)
      },
      currentDocument: {
        exists: false
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          transactionId
        ),
        fields: encodeFirestoreFields(transaction)
      },
      currentDocument: {
        exists: false
      }
    }
  ];

  await firestoreCommit(env, writes);

  return true;
}


/* =========================================================
   2. PROCESS REFERRAL COMMISSIONS
========================================================= */

async function processReferralCommissions(
  env,
  activatedUser
) {
  const referredUid = activatedUser.uid;

  const levels = CONFIG.REFERRAL_COMMISSIONS;
  let currentSponsorUid = activatedUser.sponsorUid || null;

  for (let level = 1; level <= 3; level++) {
    if (!currentSponsorUid) {
      break;
    }

    const sponsor = await firestoreGet(
      env,
      CONFIG.COLLECTIONS.USERS,
      currentSponsorUid
    );

    if (!sponsor) {
      break;
    }

    const amount = Number(
      levels[`LEVEL_${level}`] || 0
    );

    if (amount > 0 && sponsor.status === "active") {
      await awardReferralCommission(
        env,
        referredUid,
        currentSponsorUid,
        level,
        amount
      );
    }

    currentSponsorUid = sponsor.sponsorUid || null;
  }

  const referralId =
    `${activatedUser.sponsorUid}_${referredUid}`;

  if (activatedUser.sponsorUid) {
    const referral = await firestoreGet(
      env,
      CONFIG.COLLECTIONS.REFERRALS,
      referralId
    );

    if (referral) {
      await firestoreUpdateIfUnchanged(
        env,
        CONFIG.COLLECTIONS.REFERRALS,
        referralId,
        {
          status: "active",
          commissionStatus: "processed",
          activatedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        },
        referral._updateTime
      );
    }
  }
}


/* =========================================================
   3. APPROVE REGISTRATION PAYMENT
========================================================= */

async function approveRegistrationPayment(
  request,
  env,
  paymentId
) {
  const admin = await authenticateAdmin(request, env);

  if (!paymentId) {
    throw new APIError(
      "Registration payment ID is required.",
      400
    );
  }

  const payment = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,
    paymentId
  );

  if (!payment) {
    throw new APIError(
      "Registration payment not found.",
      404
    );
  }

  if (payment.status === "approved") {
    throw new APIError(
      "This registration payment has already been approved.",
      409
    );
  }

  if (payment.status !== "pending") {
    throw new APIError(
      "Only pending registration payments can be approved.",
      400
    );
  }

  const uid = payment.uid || payment.userId;

  if (!uid) {
    throw new APIError(
      "The payment does not contain a valid user ID.",
      400
    );
  }

  const user = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!user) {
    throw new APIError(
      "The associated user account was not found.",
      404
    );
  }

  const amount = Number(payment.amount || 0);

  if (amount !== CONFIG.REGISTRATION_FEE) {
    throw new APIError(
      "The registration payment amount is incorrect.",
      400
    );
  }

  const now = new Date().toISOString();

  const approvedPayment = {
    status: "approved",
    approvedBy: admin.uid,
    approvedAt: now,
    updatedAt: now
  };

  const activatedUser = {
    paymentStatus: "approved",
    registrationStatus: "approved",
    status: "active",
    accountStatus: "active",
    activatedAt: now,
    updatedAt: now
  };

  const writes = [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,
          paymentId
        ),
        fields: encodeFirestoreFields(approvedPayment)
      },
      updateMask: {
        fieldPaths: [
          "status",
          "approvedBy",
          "approvedAt",
          "updatedAt"
        ]
      },
      currentDocument: {
        updateTime: payment._updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          uid
        ),
        fields: encodeFirestoreFields(activatedUser)
      },
      updateMask: {
        fieldPaths: [
          "paymentStatus",
          "registrationStatus",
          "status",
          "accountStatus",
          "activatedAt",
          "updatedAt"
        ]
      },
      currentDocument: {
        updateTime: user._updateTime
      }
    }
  ];

  await firestoreCommit(env, writes);

  const updatedUser = {
    ...user,
    ...activatedUser,
    uid
  };

  await createAdminLog(
    env,
    admin.uid,
    "REGISTRATION_PAYMENT_APPROVED",
    uid,
    {
      paymentId,
      amount
    }
  );

  await processReferralCommissions(
    env,
    updatedUser
  );

  return successResponse({
    message: "Registration payment approved. User activated.",
    paymentId,
    uid,
    amount,
    paymentStatus: "approved",
    registrationStatus: "approved",
    accountStatus: "active"
  });
}


/* =========================================================
   4. REJECT REGISTRATION PAYMENT
========================================================= */

async function rejectRegistrationPayment(
  request,
  env,
  paymentId
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  if (!paymentId) {
    throw new APIError(
      "Registration payment ID is required.",
      400
    );
  }

  const payment = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,
    paymentId
  );

  if (!payment) {
    throw new APIError(
      "Registration payment not found.",
      404
    );
  }

  if (payment.status !== "pending") {
    throw new APIError(
      "Only pending registration payments can be rejected.",
      400
    );
  }

  const reason = String(
    body.reason || "Payment not approved by administrator."
  ).trim();

  const now = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS,
    paymentId,
    {
      status: "rejected",
      rejectionReason: reason,
      rejectedBy: admin.uid,
      rejectedAt: now,
      updatedAt: now
    },
    payment._updateTime
  );

  const uid = payment.uid || payment.userId;

  if (uid) {
    const user = await firestoreGet(
      env,
      CONFIG.COLLECTIONS.USERS,
      uid
    );

    if (user && user.paymentStatus !== "approved") {
      await firestoreUpdateIfUnchanged(
        env,
        CONFIG.COLLECTIONS.USERS,
        uid,
        {
          paymentStatus: "rejected",
          registrationStatus: "pending",
          status: "pending",
          accountStatus: "pending",
          updatedAt: now
        },
        user._updateTime
      );
    }
  }

  await createAdminLog(
    env,
    admin.uid,
    "REGISTRATION_PAYMENT_REJECTED",
    uid || null,
    {
      paymentId,
      reason
    }
  );

  return successResponse({
    message: "Registration payment rejected.",
    paymentId,
    status: "rejected",
    reason
  });
}


/* =========================================================
   5. GET ALL REGISTRATION PAYMENTS
========================================================= */

async function getAdminRegistrationPayments(
  request,
  env
) {
  await authenticateAdmin(request, env);

  const payments = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.REGISTRATION_PAYMENTS
  );

  payments.sort(sortNewest);

  return successResponse({
    payments,
    total: payments.length,

    pending: payments.filter(
      item => item.status === "pending"
    ).length,

    approved: payments.filter(
      item => item.status === "approved"
    ).length,

    rejected: payments.filter(
      item => item.status === "rejected"
    ).length
  });
}


/* =========================================================
   6. APPROVE DEPOSIT
========================================================= */

async function approveDeposit(
  request,
  env,
  depositId
) {
  const admin = await authenticateAdmin(request, env);

  if (!depositId) {
    throw new APIError(
      "Deposit ID is required.",
      400
    );
  }

  const deposit = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.DEPOSITS,
    depositId
  );

  if (!deposit) {
    throw new APIError(
      "Deposit request not found.",
      404
    );
  }

  if (deposit.status !== "pending") {
    throw new APIError(
      "Only pending deposits can be approved.",
      400
    );
  }

  const uid = deposit.uid || deposit.userId;
  const amount = assertPositiveAmount(deposit.amount);

  const user = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!user) {
    throw new APIError(
      "Deposit owner account not found.",
      404
    );
  }

  assertMemberCanTransact(user);

  const transactionId = `deposit_${depositId}`;
  const now = new Date().toISOString();

  const newBalance = getCashBalance(user) + amount;

  const transaction = {
    uid,
    type: "deposit",
    direction: "credit",
    amount,
    currency: "FC",
    status: "completed",
    description: "Approved deposit",
    referenceId: depositId,
    createdAt: now
  };

  const writes = [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          uid
        ),
        fields: encodeFirestoreFields({
          cashBalance: newBalance,
          updatedAt: now
        })
      },
      updateMask: {
        fieldPaths: ["cashBalance", "updatedAt"]
      },
      currentDocument: {
        updateTime: user._updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.DEPOSITS,
          depositId
        ),
        fields: encodeFirestoreFields({
          status: "approved",
          approvedBy: admin.uid,
          approvedAt: now,
          updatedAt: now
        })
      },
      updateMask: {
        fieldPaths: [
          "status",
          "approvedBy",
          "approvedAt",
          "updatedAt"
        ]
      },
      currentDocument: {
        updateTime: deposit._updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          transactionId
        ),
        fields: encodeFirestoreFields(transaction)
      },
      currentDocument: {
        exists: false
      }
    }
  ];

  await firestoreCommit(env, writes);

  await createAdminLog(
    env,
    admin.uid,
    "DEPOSIT_APPROVED",
    uid,
    {
      depositId,
      amount
    }
  );

  return successResponse({
    message: "Deposit approved and wallet credited.",
    depositId,
    uid,
    amount,
    newBalance,
    status: "approved"
  });
}


/* =========================================================
   7. REJECT DEPOSIT
========================================================= */

async function rejectDeposit(
  request,
  env,
  depositId
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  if (!depositId) {
    throw new APIError(
      "Deposit ID is required.",
      400
    );
  }

  const deposit = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.DEPOSITS,
    depositId
  );

  if (!deposit) {
    throw new APIError(
      "Deposit request not found.",
      404
    );
  }

  if (deposit.status !== "pending") {
    throw new APIError(
      "Only pending deposits can be rejected.",
      400
    );
  }

  const reason = String(
    body.reason || "Deposit not approved."
  ).trim();

  const now = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.DEPOSITS,
    depositId,
    {
      status: "rejected",
      rejectionReason: reason,
      rejectedBy: admin.uid,
      rejectedAt: now,
      updatedAt: now
    },
    deposit._updateTime
  );

  const uid = deposit.uid || deposit.userId;

  await createAdminLog(
    env,
    admin.uid,
    "DEPOSIT_REJECTED",
    uid || null,
    {
      depositId,
      reason
    }
  );

  return successResponse({
    message: "Deposit rejected.",
    depositId,
    status: "rejected",
    reason
  });
}


/* =========================================================
   8. GET ALL DEPOSITS
========================================================= */

async function getAdminDeposits(request, env) {
  await authenticateAdmin(request, env);

  const deposits = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.DEPOSITS
  );

  deposits.sort(sortNewest);

  return successResponse({
    deposits,
    total: deposits.length,

    pending: deposits.filter(
      item => item.status === "pending"
    ).length,

    approved: deposits.filter(
      item => item.status === "approved"
    ).length,

    rejected: deposits.filter(
      item => item.status === "rejected"
    ).length
  });
}


/* =========================================================
   END OF PART 6
   PART 7 — WITHDRAWAL APPROVAL AND REJECTION
========================================================= *//* =========================================================
   PART 7 — WITHDRAWAL MANAGEMENT
========================================================= */


/* =========================================================
   1. GET ALL WITHDRAWALS
========================================================= */

async function getAdminWithdrawals(request, env) {
  await authenticateAdmin(request, env);

  const withdrawals = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS
  );

  withdrawals.sort(sortNewest);

  return successResponse({
    withdrawals,
    total: withdrawals.length,

    pending: withdrawals.filter(
      item => item.status === "pending"
    ).length,

    approved: withdrawals.filter(
      item => item.status === "approved"
    ).length,

    rejected: withdrawals.filter(
      item => item.status === "rejected"
    ).length,

    paid: withdrawals.filter(
      item => item.status === "paid"
    ).length
  });
}


/* =========================================================
   2. APPROVE WITHDRAWAL
========================================================= */

async function approveWithdrawal(
  request,
  env,
  withdrawalId
) {
  const admin = await authenticateAdmin(request, env);

  if (!withdrawalId) {
    throw new APIError(
      "Withdrawal ID is required.",
      400
    );
  }

  const withdrawal = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS,
    withdrawalId
  );

  if (!withdrawal) {
    throw new APIError(
      "Withdrawal request not found.",
      404
    );
  }

  if (withdrawal.status !== "pending") {
    throw new APIError(
      "Only pending withdrawals can be approved.",
      400
    );
  }

  const now = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS,
    withdrawalId,
    {
      status: "approved",
      approvedBy: admin.uid,
      approvedAt: now,
      updatedAt: now
    },
    withdrawal._updateTime
  );

  await createAdminLog(
    env,
    admin.uid,
    "WITHDRAWAL_APPROVED",
    withdrawal.uid || withdrawal.userId || null,
    {
      withdrawalId,
      amount: Number(withdrawal.amount || 0)
    }
  );

  return successResponse({
    message: "Withdrawal approved. Payment must be processed manually.",
    withdrawalId,
    status: "approved",
    amount: Number(withdrawal.amount || 0)
  });
}


/* =========================================================
   3. REJECT WITHDRAWAL
========================================================= */

async function rejectWithdrawal(
  request,
  env,
  withdrawalId
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  if (!withdrawalId) {
    throw new APIError(
      "Withdrawal ID is required.",
      400
    );
  }

  const withdrawal = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS,
    withdrawalId
  );

  if (!withdrawal) {
    throw new APIError(
      "Withdrawal request not found.",
      404
    );
  }

  if (withdrawal.status !== "pending" &&
      withdrawal.status !== "approved") {
    throw new APIError(
      "This withdrawal cannot be rejected.",
      400
    );
  }

  const uid = withdrawal.uid || withdrawal.userId;

  const user = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!user) {
    throw new APIError(
      "Withdrawal owner account not found.",
      404
    );
  }

  const amount = assertPositiveAmount(withdrawal.amount);
  const reason = String(
    body.reason || "Withdrawal request rejected."
  ).trim();

  const now = new Date().toISOString();

  const newBalance = getCashBalance(user) + amount;

  const transactionId = `withdrawal_refund_${withdrawalId}`;

  const transaction = {
    uid,
    type: "withdrawal_refund",
    direction: "credit",
    amount,
    currency: "FC",
    status: "completed",
    description: "Withdrawal refund",
    referenceId: withdrawalId,
    createdAt: now
  };

  const writes = [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          uid
        ),
        fields: encodeFirestoreFields({
          cashBalance: newBalance,
          updatedAt: now
        })
      },
      updateMask: {
        fieldPaths: ["cashBalance", "updatedAt"]
      },
      currentDocument: {
        updateTime: user._updateTime
              }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.WITHDRAWALS,
          withdrawalId
        ),
        fields: encodeFirestoreFields({
          status: "rejected",
          rejectionReason: reason,
          rejectedBy: admin.uid,
          rejectedAt: now,
          updatedAt: now
        })
      },
      updateMask: {
        fieldPaths: [
          "status",
          "rejectionReason",
          "rejectedBy",
          "rejectedAt",
          "updatedAt"
        ]
      },
      currentDocument: {
        updateTime: withdrawal._updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          transactionId
        ),
        fields: encodeFirestoreFields(transaction)
      },
      currentDocument: {
        exists: false
      }
    }
  ];

  await firestoreCommit(env, writes);

  await createAdminLog(
    env,
    admin.uid,
    "WITHDRAWAL_REJECTED",
    uid,
    {
      withdrawalId,
      amount,
      reason
    }
  );

  return successResponse({
    message: "Withdrawal rejected and funds refunded.",
    withdrawalId,
    status: "rejected",
    refundedAmount: amount,
    newBalance
  });
}


/* =========================================================
   4. MARK WITHDRAWAL AS PAID
========================================================= */

async function markWithdrawalAsPaid(
  request,
  env,
  withdrawalId
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  if (!withdrawalId) {
    throw new APIError(
      "Withdrawal ID is required.",
      400
    );
  }

  const withdrawal = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS,
    withdrawalId
  );

  if (!withdrawal) {
    throw new APIError(
      "Withdrawal request not found.",
      404
    );
  }

  if (withdrawal.status !== "approved") {
    throw new APIError(
      "Only approved withdrawals can be marked as paid.",
      400
    );
  }

  const transferReference = String(
    body.transferReference || body.reference || ""
  ).trim();

  if (!transferReference) {
    throw new APIError(
      "Enter the transfer reference before marking this withdrawal as paid.",
      400
    );
  }

  const now = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS,
    withdrawalId,
    {
      status: "paid",
      transferReference,
      paidBy: admin.uid,
      paidAt: now,
      updatedAt: now
    },
    withdrawal._updateTime
  );

  await createAdminLog(
    env,
    admin.uid,
    "WITHDRAWAL_MARKED_PAID",
    withdrawal.uid || withdrawal.userId || null,
    {
      withdrawalId,
      amount: Number(withdrawal.amount || 0),
      transferReference
    }
  );

  return successResponse({
    message: "Withdrawal marked as paid.",
    withdrawalId,
    status: "paid",
    transferReference,
    amount: Number(withdrawal.amount || 0)
  });
}


/* =========================================================
   5. GET WITHDRAWAL DETAILS
========================================================= */

async function getAdminWithdrawalDetails(
  request,
  env,
  withdrawalId
) {
  await authenticateAdmin(request, env);

  if (!withdrawalId) {
    throw new APIError(
      "Withdrawal ID is required.",
      400
    );
  }

  const withdrawal = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS,
    withdrawalId
  );

  if (!withdrawal) {
    throw new APIError(
      "Withdrawal request not found.",
      404
    );
  }

  const uid = withdrawal.uid || withdrawal.userId;

  const user = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  return successResponse({
    withdrawal,
    user: user
      ? {
          uid,
          fullName: user.fullName || user.name || "",
          email: user.email || "",
          phone: user.phone || "",
          status: user.status || "unknown"
        }
      : null
  });
}


/* =========================================================
   6. GET WITHDRAWAL SUMMARY
========================================================= */

async function getWithdrawalSummary(request, env) {
  await authenticateAdmin(request, env);

  const withdrawals = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.WITHDRAWALS
  );

  const pending = withdrawals.filter(
    item => item.status === "pending"
  );

  const approved = withdrawals.filter(
    item => item.status === "approved"
  );

  const rejected = withdrawals.filter(
    item => item.status === "rejected"
  );

  const paid = withdrawals.filter(
    item => item.status === "paid"
  );

  const sumAmounts = items =>
    items.reduce(
      (sum, item) => sum + Number(item.amount || 0),
      0
    );

  return successResponse({
    totalRequests: withdrawals.length,

    pending: {
      count: pending.length,
      amount: sumAmounts(pending)
    },

    approved: {
      count: approved.length,
      amount: sumAmounts(approved)
    },

    rejected: {
      count: rejected.length,
      amount: sumAmounts(rejected)
    },

    paid: {
      count: paid.length,
      amount: sumAmounts(paid)
    }
  });
}


/* =========================================================
   END OF PART 7
   PART 8 — TASKS, NOTIFICATIONS AND ADMIN TOOLS
========================================================= *//* =========================================================
   PART 8 — TASKS, NOTIFICATIONS AND ADMIN TOOLS
========================================================= */


/* =========================================================
   1. GET AVAILABLE MEMBER TASKS
========================================================= */

async function getMemberTasks(request, env) {
  const auth = await authenticateMember(request, env);

  const allTasks = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASKS
  );

  const allSubmissions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS
  );

  const today = new Date().toISOString().slice(0, 10);

  const completedToday = allSubmissions.filter(item =>
    item.uid === auth.uid &&
    item.status === "approved" &&
    String(item.createdAt || "").slice(0, 10) === today
  ).length;

  const tasks = allTasks
    .filter(item =>
      item.status === "active" &&
      item.enabled !== false
    )
    .sort(sortNewest);

  return successResponse({
    tasks,
    total: tasks.length,

    dailyProgress: {
      completed: completedToday,
      limit: CONFIG.DAILY_TASK_LIMIT,
      remaining: Math.max(
        0,
        CONFIG.DAILY_TASK_LIMIT - completedToday
      )
    },

    rewardPerTask: CONFIG.TASK_REWARD_POINTS,
    rewardType: "entertainment_points",
    pointsAreCash: false
  });
}


/* =========================================================
   2. SUBMIT A TASK FOR REVIEW
========================================================= */

async function submitMemberTask(request, env) {
  const auth = await authenticateMember(request, env);
  const body = await readJSON(request);

  assertMemberCanTransact(auth.profile);

  const taskId = String(body.taskId || "").trim();

  if (!taskId) {
    throw new APIError(
      "Task ID is required.",
      400
    );
  }

  const task = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.TASKS,
    taskId
  );

  if (!task || task.status !== "active" || task.enabled === false) {
    throw new APIError(
      "This task is not available.",
      404
    );
  }

  const allSubmissions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS
  );

  const today = new Date().toISOString().slice(0, 10);

  const todaysSubmissions = allSubmissions.filter(item =>
    item.uid === auth.uid &&
    String(item.createdAt || "").slice(0, 10) === today &&
    ["pending", "approved"].includes(item.status)
  );

  if (todaysSubmissions.length >= CONFIG.DAILY_TASK_LIMIT) {
    throw new APIError(
      "You have reached your daily task limit.",
      400
    );
  }

  const alreadySubmitted = todaysSubmissions.some(
    item => item.taskId === taskId
  );

  if (alreadySubmitted) {
    throw new APIError(
      "You have already submitted this task today.",
      409
    );
  }

  const proof = String(
    body.proof || body.proofUrl || body.description || ""
  ).trim();

  if (!proof || proof.length < 3) {
    throw new APIError(
      "Please provide proof of task completion.",
      400
    );
  }

  if (proof.length > 2000) {
    throw new APIError(
      "Task proof is too long.",
      400
    );
  }

  const submissionId = crypto.randomUUID();
  const now = new Date().toISOString();

  const submission = {
    uid: auth.uid,
    taskId,
    taskTitle: task.title || task.name || "Task",
    proof,
    rewardPoints: CONFIG.TASK_REWARD_POINTS,
    status: "pending",
    createdAt: now,
    updatedAt: now
  };

  await firestoreSafeCreate(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
    submissionId,
    submission
  );

  return successResponse({
    message: "Task submitted successfully. Awaiting admin review.",
    submissionId,
    status: "pending",
    rewardPoints: CONFIG.TASK_REWARD_POINTS
  }, 201);
}


/* =========================================================
   3. GET MEMBER TASK SUBMISSIONS
========================================================= */

async function getMemberTaskSubmissions(request, env) {
  const auth = await authenticateMember(request, env);

  const allSubmissions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS
  );

  const submissions = allSubmissions
    .filter(item => item.uid === auth.uid)
    .sort(sortNewest);

  return successResponse({
    submissions,
    total: submissions.length,

    pending: submissions.filter(
      item => item.status === "pending"
    ).length,

    approved: submissions.filter(
      item => item.status === "approved"
    ).length,

    rejected: submissions.filter(
      item => item.status === "rejected"
    ).length
  });
}


/* =========================================================
   4. GET ALL ADMIN TASKS
========================================================= */

async function getAdminTasks(request, env) {
  await authenticateAdmin(request, env);

  const tasks = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASKS
  );

  tasks.sort(sortNewest);

  return successResponse({
    tasks,
    total: tasks.length
  });
}


/* =========================================================
   5. CREATE TASK
========================================================= */

async function createAdminTask(request, env) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  const title = String(body.title || body.name || "").trim();
  const description = String(body.description || "").trim();
  const category = String(body.category || "daily").trim();

  if (!title || title.length < 3) {
    throw new APIError(
      "Task title must contain at least 3 characters.",
      400
    );
  }

  if (title.length > 120 || description.length > 2000) {
    throw new APIError(
      "Task information is too long.",
      400
    );
  }

  const allowedCategories = [
    "daily",
    "video",
    "social",
    "survey",
    "other"
  ];

  if (!allowedCategories.includes(category)) {
    throw new APIError(
      "Invalid task category.",
      400
    );
  }

  const taskId = crypto.randomUUID();
  const now = new Date().toISOString();

  const task = {
    title,
    name: title,
    description,
    category,
    rewardPoints: CONFIG.TASK_REWARD_POINTS,
    status: "active",
    enabled: true,
    createdBy: admin.uid,
    createdAt: now,
    updatedAt: now
  };

  await firestoreSafeCreate(
    env,
    CONFIG.COLLECTIONS.TASKS,
    taskId,
    task
  );

  await createAdminLog(
    env,
    admin.uid,
    "TASK_CREATED",
    null,
    {
      taskId,
      title,
      category
    }
  );

  return successResponse({
    message: "Task created successfully.",
    taskId,
    task
  }, 201);
}


/* =========================================================
   6. UPDATE TASK
========================================================= */

async function updateAdminTask(
  request,
  env,
  taskId
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  if (!taskId) {
    throw new APIError(
      "Task ID is required.",
      400
    );
  }

  const task = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.TASKS,
    taskId
  );

  if (!task) {
    throw new APIError(
      "Task not found.",
      404
    );
  }

  const updates = {};

  if (body.title !== undefined) {
    const title = String(body.title).trim();

    if (title.length < 3 || title.length > 120) {
      throw new APIError(
        "Invalid task title.",
        400
      );
    }

    updates.title = title;
    updates.name = title;
  }

  if (body.description !== undefined) {
    const description = String(body.description).trim();

    if (description.length > 2000) {
      throw new APIError(
        "Task description is too long.",
        400
      );
    }

    updates.description = description;
  }

  if (body.category !== undefined) {
    const category = String(body.category).trim();

    if (![
      "daily",
      "video",
      "social",
      "survey",
      "other"
    ].includes(category)) {
      throw new APIError(
        "Invalid task category.",
        400
      );
    }

    updates.category = category;
  }

  if (body.status !== undefined) {
    const status = String(body.status).trim();

    if (!["active", "inactive", "disabled"].includes(status)) {
      throw new APIError(
        "Invalid task status.",
        400
      );
    }

    updates.status = status;
    updates.enabled = status === "active";
  }

  if (Object.keys(updates).length === 0) {
    throw new APIError(
      "No valid task updates were provided.",
      400
    );
  }

  updates.updatedAt = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.TASKS,
    taskId,
    updates,
    task._updateTime
  );

  await createAdminLog(
    env,
    admin.uid,
    "TASK_UPDATED",
    null,
    {
      taskId,
      fields: Object.keys(updates)
    }
  );

  return successResponse({
    message: "Task updated successfully.",
    taskId,
    updatedFields: Object.keys(updates)
  });
}


/* =========================================================
   7. GET ALL TASK SUBMISSIONS FOR ADMIN
========================================================= */

async function getAdminTaskSubmissions(request, env) {
  await authenticateAdmin(request, env);

  const submissions = await firestoreGetAll(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS
  );

  submissions.sort(sortNewest);

  return successResponse({
    submissions,
    total: submissions.length,

    pending: submissions.filter(
      item => item.status === "pending"
    ).length,

    approved: submissions.filter(
      item => item.status === "approved"
    ).length,

    rejected: submissions.filter(
      item => item.status === "rejected"
    ).length
  });
}


/* =========================================================
   8. APPROVE TASK SUBMISSION
========================================================= */

async function approveTaskSubmission(
  request,
  env,
  submissionId
) {
  const admin = await authenticateAdmin(request, env);

  if (!submissionId) {
    throw new APIError(
      "Submission ID is required.",
      400
    );
  }

  const submission = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
    submissionId
  );

  if (!submission) {
    throw new APIError(
      "Task submission not found.",
      404
    );
  }

  if (submission.status !== "pending") {
    throw new APIError(
      "Only pending task submissions can be approved.",
      400
    );
  }

  const uid = submission.uid;

  const user = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.USERS,
    uid
  );

  if (!user) {
    throw new APIError(
      "Member account not found.",
      404
    );
  }

  assertMemberCanTransact(user);

  const points = CONFIG.TASK_REWARD_POINTS;
  const newBalance = getPointsBalance(user) + points;

  const now = new Date().toISOString();
  const transactionId = `task_reward_${submissionId}`;

  const transaction = {
    uid,
    type: "task_reward",
    direction: "credit",
    amount: points,
    currency: "POINTS",
    status: "completed",
    description: "Approved task reward",
    referenceId: submissionId,
    createdAt: now
  };

  const writes = [
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.USERS,
          uid
        ),
        fields: encodeFirestoreFields({
          entertainmentPoints: newBalance,
          pointsBalance: newBalance,
          updatedAt: now
        })
      },
      updateMask: {
        fieldPaths: [
          "entertainmentPoints",
          "pointsBalance",
          "updatedAt"
        ]
      },
      currentDocument: {
        updateTime: user._updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
          submissionId
        ),
        fields: encodeFirestoreFields({
          status: "approved",
          approvedBy: admin.uid,
          approvedAt: now,
          awardedPoints: points,
          updatedAt: now
        })
      },
      updateMask: {
        fieldPaths: [
          "status",
          "approvedBy",
          "approvedAt",
          "awardedPoints",
          "updatedAt"
        ]
      },
      currentDocument: {
        updateTime: submission._updateTime
      }
    },
    {
      update: {
        name: firestoreDocumentName(
          CONFIG.COLLECTIONS.TRANSACTIONS,
          transactionId
        ),
        fields: encodeFirestoreFields(transaction)
      },
      currentDocument: {
        exists: false
      }
    }
  ];

  await firestoreCommit(env, writes);

  await createAdminLog(
    env,
    admin.uid,
    "TASK_SUBMISSION_APPROVED",
    uid,
    {
      submissionId,
      points
    }
  );

  return successResponse({
    message: "Task approved. Entertainment points awarded.",
    submissionId,
    uid,
    awardedPoints: points,
    newPointsBalance: newBalance
  });
}


/* =========================================================
   9. REJECT TASK SUBMISSION
========================================================= */

async function rejectTaskSubmission(
  request,
  env,
  submissionId
) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  if (!submissionId) {
    throw new APIError(
      "Submission ID is required.",
      400
    );
  }

  const submission = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
    submissionId
  );

  if (!submission) {
    throw new APIError(
      "Task submission not found.",
      404
    );
  }

  if (submission.status !== "pending") {
    throw new APIError(
      "Only pending submissions can be rejected.",
      400
    );
  }

  const reason = String(
    body.reason || "Task proof was not accepted."
  ).trim();

  const now = new Date().toISOString();

  await firestoreUpdateIfUnchanged(
    env,
    CONFIG.COLLECTIONS.TASK_SUBMISSIONS,
    submissionId,
    {
      status: "rejected",
      rejectionReason: reason,
      rejectedBy: admin.uid,
      rejectedAt: now,
      updatedAt: now
    },
    submission._updateTime
  );

  await createAdminLog(
    env,
    admin.uid,
    "TASK_SUBMISSION_REJECTED",
    submission.uid || null,
    {
      submissionId,
      reason
    }
  );

  return successResponse({
    message: "Task submission rejected.",
    submissionId,
    status: "rejected",
    reason
  });
}


/* =========================================================
   10. CREATE ADMIN NOTIFICATION
========================================================= */

async function createAdminNotification(request, env) {
  const admin = await authenticateAdmin(request, env);
  const body = await readJSON(request);

  const title = String(body.title || "").trim();
  const message = String(body.message || body.body || "").trim();

  const audience = String(
    body.audience || "all"
       ).trim();

  const targetUid = body.targetUid
    ? String(body.targetUid).trim()
    : null;

  if (!title || title.length < 2) {
    throw new APIError(
      "Notification title is required.",
      400
    );
  }

  if (!message || message.length < 2) {
    throw new APIError(
      "Notification message is required.",
      400
    );
  }

  if (title.length > 120 || message.length > 2000) {
    throw new APIError(
      "Notification content is too long.",
      400
    );
  }

  if (!["all", "member"].includes(audience)) {
    throw new APIError(
      "Invalid notification audience.",
      400
    );
  }

  if (audience === "member" && !targetUid) {
    throw new APIError(
      "A target member ID is required.",
      400
    );
  }

  if (targetUid) {
    const targetUser = await firestoreGet(
      env,
      CONFIG.COLLECTIONS.USERS,
      targetUid
    );

    if (!targetUser) {
      throw new APIError(
        "Target member not found.",
        404
      );
    }
  }

  const notificationId = crypto.randomUUID();
  const now = new Date().toISOString();

  const notification = {
    title,
    message,
    audience,
    uid: audience === "member" ? targetUid : null,
    targetUid: audience === "member" ? targetUid : null,
    read: false,
    createdBy: admin.uid,
    createdAt: now
  };

  await firestoreSafeCreate(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS,
    notificationId,
    notification
  );

  await createAdminLog(
    env,
    admin.uid,
    "NOTIFICATION_CREATED",
    targetUid,
    {
      notificationId,
      audience,
      title
    }
  );

  return successResponse({
    message: "Notification created successfully.",
    notificationId,
    audience
  }, 201);
}


/* =========================================================
   11. DELETE ADMIN NOTIFICATION
========================================================= */

async function deleteAdminNotification(
  request,
  env,
  notificationId
) {
  const admin = await authenticateAdmin(request, env);

  if (!notificationId) {
    throw new APIError(
      "Notification ID is required.",
      400
    );
  }

  const notification = await firestoreGet(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS,
    notificationId
  );

  if (!notification) {
    throw new APIError(
      "Notification not found.",
      404
    );
  }

  await firestoreDelete(
    env,
    CONFIG.COLLECTIONS.NOTIFICATIONS,
    notificationId
  );

  await createAdminLog(
    env,
    admin.uid,
    "NOTIFICATION_DELETED",
    notification.targetUid || notification.uid || null,
    {
      notificationId
    }
  );

  return successResponse({
    message: "Notification deleted successfully.",
    notificationId
  });
}


/* =========================================================
   12. GET ADMIN SYSTEM SUMMARY
========================================================= */

async function getAdminSystemSummary(request, env) {
  await authenticateAdmin(request, env);

  const [
    users,
    tasks,
    submissions,
    notifications,
    transactions
  ] = await Promise.all([
    firestoreGetAll(env, CONFIG.COLLECTIONS.USERS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.TASKS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.TASK_SUBMISSIONS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.NOTIFICATIONS),
    firestoreGetAll(env, CONFIG.COLLECTIONS.TRANSACTIONS)
  ]);

  return successResponse({
    system: {
      service: CONFIG.SERVICE,
      version: CONFIG.VERSION,
      status: "online",
      registrationFee: CONFIG.REGISTRATION_FEE,
      minimumWithdrawal: CONFIG.MIN_WITHDRAWAL,
      taskRewardPoints: CONFIG.TASK_REWARD_POINTS,
      dailyTaskLimit: CONFIG.DAILY_TASK_LIMIT
    },

    counts: {
      users: users.length,
      activeUsers: users.filter(
        item => item.status === "active"
      ).length,

      tasks: tasks.length,
      activeTasks: tasks.filter(
        item => item.status === "active"
      ).length,

      taskSubmissions: submissions.length,
      pendingSubmissions: submissions.filter(
        item => item.status === "pending"
      ).length,

      notifications: notifications.length,
      transactions: transactions.length
    }
  });
}


/* =========================================================
   END OF PART 8
   PART 9 — MAIN WORKER, ROUTES AND ERROR HANDLING
========================================================= *//* =========================================================
   PART 9 — MAIN WORKER, API ROUTES AND ERROR HANDLING
========================================================= */


/* =========================================================
   1. ROUTE PARAMETER HELPER
========================================================= */

function getRouteId(path, pattern) {
  const match = path.match(pattern);

  if (!match || !match[1]) {
    return null;
  }

  try {
    return decodeURIComponent(match[1]);
  } catch {
    throw new APIError(
      "Invalid route parameter.",
      400
    );
  }
}


/* =========================================================
   2. METHOD NOT ALLOWED RESPONSE
========================================================= */

function methodNotAllowed() {
  return new Response(
    JSON.stringify({
      success: false,
      error: "Method not allowed."
    }),
    {
      status: 405,
      headers: {
        "Content-Type": "application/json",
        "Allow": "GET, POST, PATCH, DELETE, OPTIONS"
      }
    }
  );
}


/* =========================================================
   3. NOT FOUND RESPONSE
========================================================= */

function routeNotFound() {
  return new Response(
    JSON.stringify({
      success: false,
      error: "API endpoint not found."
    }),
    {
      status: 404,
      headers: {
        "Content-Type": "application/json"
      }
    }
  );
}


/* =========================================================
   4. MAIN API ROUTER
========================================================= */

async function handleAPI(request, env) {
  const url = new URL(request.url);

  // Normalize routes so /admin/users and /api/admin/users resolve identically.
  let path = url.pathname.replace(/\/+/g, "/").replace(/\/+$/, "") || "/";
  if (path.startsWith("/admin/") || path.startsWith("/member/")) {
    path = "/api" + path;
  }
  const method = request.method.toUpperCase();

  /* -------------------------------------------------------
     HEALTH CHECK
  ------------------------------------------------------- */

  if (
    path === "/" ||
    path === "/health" ||
    path === "/api/health"
  ) {
    if (method !== "GET") {
      return methodNotAllowed();
    }

    return successResponse({
      service: CONFIG.SERVICE,
      version: CONFIG.VERSION,
      status: "online",
      verificationRequired: false,
      features: [
        "firebase-authentication",
        "member-registration",
        "manual-registration-payment",
        "admin-user-management",
        "registration-payment-approval",
        "deposit-management",
        "withdrawal-management",
        "referral-commissions",
        "task-management",
        "entertainment-points",
        "member-notifications",
        "admin-activity-logs"
      ]
    });
  }


  /* =======================================================
     MEMBER REGISTRATION
  ======================================================= */

  if (
    path === "/api/member/register" &&
    method === "POST"
  ) {
    return registerMember(request, env);
  }


  /* =======================================================
     MEMBER PROFILE
  ======================================================= */

  if (
    path === "/api/member/profile" &&
    method === "GET"
  ) {
    return getMemberProfile(request, env);
  }

  if (
    path === "/api/member/profile" &&
    method === "PATCH"
  ) {
    return updateMemberProfile(request, env);
  }


  /* =======================================================
     MEMBER DASHBOARD
  ======================================================= */

  if (
    path === "/api/member/dashboard" &&
    method === "GET"
  ) {
    return getMemberDashboard(request, env);
  }


  /* =======================================================
     MEMBER REGISTRATION PAYMENT
  ======================================================= */

  if (
    path === "/api/member/registration-payment" &&
    method === "POST"
  ) {
    return submitRegistrationPayment(request, env);
  }


  /* =======================================================
     MEMBER REFERRALS
  ======================================================= */

  if (
    path === "/api/member/referrals" &&
    method === "GET"
  ) {
    return getMemberReferrals(request, env);
  }


  /* =======================================================
     MEMBER DEPOSITS
  ======================================================= */

  if (
    path === "/api/member/deposits" &&
    method === "GET"
  ) {
    return getMemberDeposits(request, env);
  }

  if (
    path === "/api/member/deposits" &&
    method === "POST"
  ) {
    return createDepositRequest(request, env);
  }


  /* =======================================================
     MEMBER WITHDRAWALS
  ======================================================= */

  if (
    path === "/api/member/withdrawals" &&
    method === "GET"
  ) {
    return getMemberWithdrawals(request, env);
  }

  if (
    path === "/api/member/withdrawals" &&
    method === "POST"
  ) {
    return createWithdrawalRequest(request, env);
  }


  /* =======================================================
     MEMBER TRANSACTIONS
  ======================================================= */

  if (
    path === "/api/member/transactions" &&
    method === "GET"
  ) {
    return getMemberTransactions(request, env);
  }


  /* =======================================================
     MEMBER NOTIFICATIONS
  ======================================================= */

  if (
    path === "/api/member/notifications" &&
    method === "GET"
  ) {
    return getMemberNotifications(request, env);
  }

  const memberNotificationReadId = getRouteId(
    path,
    /^\/api\/member\/notifications\/([^/]+)\/read$/
  );

  if (
    memberNotificationReadId &&
    method === "POST"
  ) {
    return markNotificationAsRead(
      request,
      env,
      memberNotificationReadId
    );
  }


  /* =======================================================
     MEMBER TASKS
  ======================================================= */

  if (
    path === "/api/member/tasks" &&
    method === "GET"
  ) {
    return getMemberTasks(request, env);
  }

  if (
    path === "/api/member/tasks/submit" &&
    method === "POST"
  ) {
    return submitMemberTask(request, env);
  }

  if (
    path === "/api/member/task-submissions" &&
    method === "GET"
  ) {
    return getMemberTaskSubmissions(request, env);
  }
/* =======================================================
   ADMIN DASHBOARD — COMPATIBILITY
======================================================= */

if (
  (
    path === "/api/admin/dashboard" ||
    path === "/api/admin/overview"
  ) &&
  method === "GET"
) {
  return getAdminDashboard(request, env);
}
  if (
    path === "/api/admin/system" &&
    method === "GET"
  ) {
    return getAdminSystemSummary(request, env);
  }


  /* =======================================================
     ADMIN USERS
  ======================================================= */

  if (
    path === "/api/admin/users" &&
    method === "GET"
  ) {
    return getAdminUsers(request, env);
  }

  const adminUserStatusId = getRouteId(
    path,
    /^\/api\/admin\/users\/([^/]+)\/status$/
  );

  if (
    adminUserStatusId &&
    method === "PATCH"
  ) {
    return updateUserStatus(
      request,
      env,
      adminUserStatusId
    );
  }

  const adminUserDetailsId = getRouteId(
    path,
    /^\/api\/admin\/users\/([^/]+)$/
  );

  if (
    adminUserDetailsId &&
    method === "GET"
  ) {
    return getAdminUserDetails(
      request,
      env,
      adminUserDetailsId
    );
  }

  if (
    adminUserDetailsId &&
    method === "PATCH"
  ) {
    return updateAdminUser(
      request,
      env,
      adminUserDetailsId
    );
  }


  /* =======================================================
     ADMIN REGISTRATION PAYMENTS
  ======================================================= */

  if (
    path === "/api/admin/registration-payments" &&
    method === "GET"
  ) {
    return getAdminRegistrationPayments(
      request,
      env
    );
  }

  const registrationPaymentApproveId = getRouteId(
    path,
    /^\/api\/admin\/registration-payments\/([^/]+)\/approve$/
  );

  if (
    registrationPaymentApproveId &&
    method === "POST"
  ) {
    return approveRegistrationPayment(
      request,
      env,
      registrationPaymentApproveId
    );
  }

  const registrationPaymentRejectId = getRouteId(
    path,
    /^\/api\/admin\/registration-payments\/([^/]+)\/reject$/
  );

  if (
    registrationPaymentRejectId &&
    method === "POST"
  ) {
    return rejectRegistrationPayment(
      request,
      env,
      registrationPaymentRejectId
    );
  }


  /* =======================================================
     ADMIN DEPOSITS
  ======================================================= */

  if (
    path === "/api/admin/deposits" &&
    method === "GET"
  ) {
    return getAdminDeposits(request, env);
  }

  const depositApproveId = getRouteId(
    path,
    /^\/api\/admin\/deposits\/([^/]+)\/approve$/
  );

  if (
    depositApproveId &&
    method === "POST"
  ) {
    return approveDeposit(
      request,
      env,
      depositApproveId
    );
  }

  const depositRejectId = getRouteId(
    path,
    /^\/api\/admin\/deposits\/([^/]+)\/reject$/
  );

  if (
    depositRejectId &&
    method === "POST"
  ) {
    return rejectDeposit(
      request,
      env,
      depositRejectId
    );
  }


  /* =======================================================
     ADMIN WITHDRAWALS
  ======================================================= */

  if (
    path === "/api/admin/withdrawals" &&
    method === "GET"
  ) {
    return getAdminWithdrawals(request, env);
  }

  if (
    path === "/api/admin/withdrawals/summary" &&
    method === "GET"
  ) {
    return getWithdrawalSummary(request, env);
  }

  const withdrawalApproveId = getRouteId(
    path,
    /^\/api\/admin\/withdrawals\/([^/]+)\/approve$/
  );

  if (
    withdrawalApproveId &&
    method === "POST"
  ) {
    return approveWithdrawal(
      request,
      env,
      withdrawalApproveId
    );
  }

  const withdrawalRejectId = getRouteId(
    path,
    /^\/api\/admin\/withdrawals\/([^/]+)\/reject$/
  );

  if (
    withdrawalRejectId &&
    method === "POST"
  ) {
    return rejectWithdrawal(
      request,
      env,
      withdrawalRejectId
    );
  }

  const withdrawalPaidId = getRouteId(
    path,
    /^\/api\/admin\/withdrawals\/([^/]+)\/paid$/
  );

  if (
    withdrawalPaidId &&
    method === "POST"
  ) {
    return markWithdrawalAsPaid(
      request,
      env,
      withdrawalPaidId
    );
  }

  const withdrawalDetailsId = getRouteId(
    path,
    /^\/api\/admin\/withdrawals\/([^/]+)$/
  );

  if (
    withdrawalDetailsId &&
    method === "GET"
  ) {
    return getAdminWithdrawalDetails(
      request,
      env,
      withdrawalDetailsId
    );
  }


  /* =======================================================
     ADMIN REFERRALS
  ======================================================= */

  if (
    path === "/api/admin/referrals" &&
    method === "GET"
  ) {
    return getAdminReferrals(request, env);
  }


  /* =======================================================
     ADMIN TRANSACTIONS
  ======================================================= */

  if (
    path === "/api/admin/transactions" &&
    method === "GET"
  ) {
    return getAdminTransactions(request, env);
  }


  /* =======================================================
     ADMIN TASKS
  ======================================================= */

  if (
    path === "/api/admin/tasks" &&
    method === "GET"
  ) {
    return getAdminTasks(request, env);
  }

  if (
    path === "/api/admin/tasks" &&
    method === "POST"
  ) {
    return createAdminTask(request, env);
  }

  const adminTaskId = getRouteId(
    path,
    /^\/api\/admin\/tasks\/([^/]+)$/
  );

  if (
    adminTaskId &&
    method === "PATCH"
  ) {
    return updateAdminTask(
      request,
      env,
      adminTaskId
    );
  }


  /* =======================================================
     ADMIN TASK SUBMISSIONS
  ======================================================= */

  if (
    path === "/api/admin/task-submissions" &&
    method === "GET"
  ) {
    return getAdminTaskSubmissions(
      request,
      env
    );
  }

  const taskSubmissionApproveId = getRouteId(
    path,
    /^\/api\/admin\/task-submissions\/([^/]+)\/approve$/
  );

  if (
    taskSubmissionApproveId &&
    method === "POST"
  ) {
    return approveTaskSubmission(
      request,
      env,
      taskSubmissionApproveId
    );
  }

  const taskSubmissionRejectId = getRouteId(
    path,
    /^\/api\/admin\/task-submissions\/([^/]+)\/reject$/
  );

  if (
    taskSubmissionRejectId &&
    method === "POST"
  ) {
    return rejectTaskSubmission(
      request,
      env,
      taskSubmissionRejectId
    );
  }


  /* =======================================================
     ADMIN NOTIFICATIONS
  ======================================================= */

  if (
    path === "/api/admin/notifications" &&
    method === "GET"
  ) {
    return getAdminNotifications(
      request,
      env
    );
  }

  if (
    path === "/api/admin/notifications" &&
    method === "POST"
  ) {
    return createAdminNotification(
      request,
      env
    );
  }

  const adminNotificationDeleteId = getRouteId(
    path,
    /^\/api\/admin\/notifications\/([^/]+)$/
  );

  if (
    adminNotificationDeleteId &&
    method === "DELETE"
  ) {
    return deleteAdminNotification(
      request,
      env,
      adminNotificationDeleteId
    );
  }


  /* =======================================================
     ADMIN ACTIVITY LOGS
  ======================================================= */

  if (
    path === "/api/admin/activity-logs" &&
    method === "GET"
  ) {
    return getAdminActivityLogs(
      request,
      env
    );
  }


  /* =======================================================
     UNKNOWN ROUTE
  ======================================================= */

  return routeNotFound();
}

/* =========================================================
   GAEL TECH WORKER — CORRECTED ENTRY POINT
========================================================= */

var worker_default = {
  async fetch(request, env, ctx) {

    // CORS preflight
    if (request.method === "OPTIONS") {
      return handleOptions(request);
    }

    try {
      const response = await handleAPI(request, env);

      const headers = new Headers(response.headers);
      const cors = getCORSHeaders(request);

      for (const [key, value] of cors.entries()) {
        headers.set(key, value);
      }

      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("Cache-Control", "no-store");

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers
      });

    } catch (error) {

      console.error("GAEL TECH API ERROR:", error);

      const status =
        Number(error.status || error.statusCode) || 500;

      const safeStatus =
        status >= 400 && status <= 599 ? status : 500;

      const message =
        safeStatus === 500
          ? "An internal server error occurred."
          : error.message || "Request failed.";

      const headers = new Headers({
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      });

      const cors = getCORSHeaders(request);

      for (const [key, value] of cors.entries()) {
        headers.set(key, value);
      }

      return new Response(
        JSON.stringify({
          success: false,
          error: message,
          status: safeStatus
        }),
        {
          status: safeStatus,
          headers
        }
      );
    }
  }
};

/* =========================================================
   END OF GAEL TECH WORKER
========================================================= */

export {
  worker_default as default

};
