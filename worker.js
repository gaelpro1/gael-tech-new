/* =========================================================
   GAEL TECH WORKER v13.1
   PART 1/4
   CONFIGURATION, SECURITY AND CORE UTILITIES
   ========================================================= */

const CONFIG = {
  VERSION: "13.1",
  PROJECT_ID: "gael-tech",
  ADMIN_EMAIL: "gaelmpango080@gmail.com",

  ALLOWED_ORIGINS: [
    "https://gaelpro1.github.io"
  ],

  REGISTRATION_FEE: 5000,
  MIN_WITHDRAWAL: 10000,

  TASK_REWARD: 50,
  DAILY_TASK_LIMIT: 3,

  REFERRAL_COMMISSIONS: [
    1500,
    750,
    300
  ],

  POINTS_PER_FC: 2,

  FIREBASE_AUTH_URL:
    "https://identitytoolkit.googleapis.com/v1",

  FIREBASE_SECURE_TOKEN_URL:
    "https://securetoken.googleapis.com/v1",

  FIRESTORE_URL:
    "https://firestore.googleapis.com/v1"
};

const encoder = new TextEncoder();

let cachedGoogleToken = null;
let googleTokenExpiry = 0;

let cachedFirebaseKeys = null;
let firebaseKeysExpiry = 0;

/* =========================================================
   RESPONSE HELPERS
   ========================================================= */

function jsonResponse(data, status = 200, request = null) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  };

  if (request) {
    Object.assign(headers, corsHeaders(request));
  }

  return new Response(JSON.stringify(data), {
    status,
    headers
  });
}

function errorResponse(message, status = 400, request = null) {
  return jsonResponse({
    success: false,
    error: message
  }, status, request);
}

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";

  const allowed = CONFIG.ALLOWED_ORIGINS.includes(origin);

  return {
    "Access-Control-Allow-Origin": allowed ? origin : "null",
    "Access-Control-Allow-Methods":
      "GET, POST, PATCH, OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function successResponse(data = {}, request = null) {
  return jsonResponse({
    success: true,
    ...data
  }, 200, request);
}

/* =========================================================
   GENERAL UTILITIES
   ========================================================= */

function timestamp() {
  return new Date().toISOString();
}

function makeId(prefix = "GT") {
  return prefix + "_" +
    crypto.randomUUID().replace(/-/g, "");
}

function safeId(value) {
  const id = String(value || "");

  if (
    !id ||
    id.length > 150 ||
    id.includes("/") ||
    id.includes("\\") ||
    id.includes("..")
  ) {
    throw new Error("Invalid document ID.");
  }

  return id;
}

function normalizeEmail(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

function normalizePhone(value) {
  let phone = String(value || "")
    .replace(/[^\d+]/g, "");

  if (phone.startsWith("00")) {
    phone = "+" + phone.slice(2);
  }

  if (phone.startsWith("0")) {
    phone = "+243" + phone.slice(1);
  }

  if (/^243\d{9}$/.test(phone)) {
    phone = "+" + phone;
  }

  return phone;
}

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validPhone(phone) {
  return /^\+243\d{9}$/.test(phone);
}

function toNumber(value) {
  const number = Number(value);

  return Number.isFinite(number) ? number : 0;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

/* =========================================================
   REQUEST BODY
   ========================================================= */

async function readJSON(request) {
  const contentType =
    request.headers.get("Content-Type") || "";

  if (!contentType.includes("application/json")) {
    throw new Error("Content-Type must be application/json.");
  }

  let body;

  try {
    body = await request.json();
  } catch {
    throw new Error("Invalid JSON request body.");
  }

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    throw new Error("Invalid request data.");
  }

  return body;
}

/* =========================================================
   FIREBASE CONFIGURATION
   ========================================================= */

function firestoreBase(env) {
  if (!env.FIREBASE_SERVICE_ACCOUNT) {
    throw new Error(
      "FIREBASE_SERVICE_ACCOUNT secret is missing."
    );
  }

  return (
    CONFIG.FIRESTORE_URL +
    "/projects/" +
    CONFIG.PROJECT_ID +
    "/databases/(default)/documents"
  );
}

function parseServiceAccount(env) {
  let account;

  try {
    account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
  } catch {
    throw new Error(
      "Invalid Firebase service account JSON."
    );
  }

  if (
    !account.client_email ||
    !account.private_key ||
    !account.project_id
  ) {
    throw new Error(
      "Firebase service account is incomplete."
    );
  }

  if (account.project_id !== CONFIG.PROJECT_ID) {
    throw new Error(
      "Firebase project ID does not match."
    );
  }

  return account;
}

/* =========================================================
   BASE64 AND CRYPTOGRAPHY
   ========================================================= */

function base64urlEncode(bytes) {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64urlDecode(value) {
  let base64 = String(value)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  while (base64.length % 4) {
    base64 += "=";
  }

  const binary = atob(base64);

  return Uint8Array.from(
    binary,
    character => character.charCodeAt(0)
  );
}

async function importPrivateKey(pem) {
  const cleaned = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");

  const binary = atob(cleaned);

  const bytes = Uint8Array.from(
    binary,
    character => character.charCodeAt(0)
  );

  return crypto.subtle.importKey(
    "pkcs8",
    bytes,
    {
      name: "RSASSA-PKCS1-v1_5",
      hash: "SHA-256"
    },
    false,
    ["sign"]
  );
}

/* =========================================================
   GOOGLE SERVICE ACCOUNT ACCESS TOKEN
   ========================================================= */

async function googleAccessToken(env) {
  if (
    cachedGoogleToken &&
    Date.now() < googleTokenExpiry
  ) {
    return cachedGoogleToken;
  }

  const account = parseServiceAccount(env);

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

  const unsigned =
    base64urlEncode(encoder.encode(JSON.stringify(header))) +
    "." +
    base64urlEncode(encoder.encode(JSON.stringify(payload)));

  const privateKey =
    await importPrivateKey(account.private_key);

  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    encoder.encode(unsigned)
  );

  const assertion =
    unsigned + "." + base64urlEncode(new Uint8Array(signature));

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

  const result = await response.json();

  if (!response.ok || !result.access_token) {
    throw new Error(
      "Google service authentication failed."
    );
  }

  cachedGoogleToken = result.access_token;

  cachedGoogleToken = result.access_token;

  googleTokenExpiry =
    Date.now() +
    Math.max(
      60,
      Number(result.expires_in || 3600) - 120
    ) * 1000;

  return cachedGoogleToken;
}

/* =========================================================
   FIRESTORE VALUE CONVERSION
   ========================================================= */

function firestoreValue(value) {
  if (value === null || value === undefined) {
    return { nullValue: null };
  }

  if (typeof value === "boolean") {
    return { booleanValue: value };
  }

  if (typeof value === "number") {
    if (Number.isInteger(value)) {
      return {
        integerValue: String(value)
      };
    }

    return { doubleValue: value };
  }

  if (typeof value === "string") {
    return { stringValue: value };
  }

  if (Array.isArray(value)) {
    return {
      arrayValue: {
        values: value.map(firestoreValue)
      }
    };
  }

  if (typeof value === "object") {
    const fields = {};

    for (const [key, item] of Object.entries(value)) {
      fields[key] = firestoreValue(item);
    }

    return {
      mapValue: { fields }
    };
  }

  return { nullValue: null };
}

function firestoreFields(data) {
  const fields = {};

  for (const [key, value] of Object.entries(data || {})) {
    fields[key] = firestoreValue(value);
  }

  return fields;
}

function decodeFirestoreValue(value) {
  if (!value) return null;

  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return value.doubleValue;
  if ("booleanValue" in value) return value.booleanValue;
  if ("nullValue" in value) return null;

  if ("timestampValue" in value) {
    return value.timestampValue;
  }

  if ("arrayValue" in value) {
    return (value.arrayValue.values || [])
      .map(decodeFirestoreValue);
  }

  if ("mapValue" in value) {
    return decodeFirestoreDocument({
      fields: value.mapValue.fields || {}
    });
  }

  return null;
}

function decodeFirestoreDocument(document) {
  const output = {};

  for (const [key, value] of Object.entries(
    document.fields || {}
  )) {
    output[key] = decodeFirestoreValue(value);
  }

  return output;
}

/* =========================================================
   END OF PART 1/4
   Continue with PART 2/4.
   ========================================================= *//* =========================================================
   GAEL TECH WORKER v13.1
   PART 2/4
   FIRESTORE, AUTHENTICATION AND MEMBER REGISTRATION
   ========================================================= */

/* =========================================================
   FIRESTORE REQUEST
   ========================================================= */

async function firestoreRequest(env, path, options = {}) {
  const token = await googleAccessToken(env);

  const response = await fetch(
    firestoreBase(env) + path,
    {
      ...options,
      headers: {
        "Authorization": "Bearer " + token,
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    }
  );

  const text = await response.text();

  let result = {};

  try {
    result = text ? JSON.parse(text) : {};
  } catch {
    throw new Error("Invalid Firestore response.");
  }

  if (!response.ok) {
    const message =
      result.error?.message ||
      "Firestore database request failed.";

    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return result;
}

/* =========================================================
   FIRESTORE DOCUMENT HELPERS
   ========================================================= */

function documentPath(collection, id) {
  return "/" + safeId(collection) + "/" + safeId(id);
}

async function getDocument(env, collection, id) {
  try {
    const result = await firestoreRequest(
      env,
      documentPath(collection, id)
    );

    return {
      id,
      data: decodeFirestoreDocument(result),
      updateTime: result.updateTime || null,
      exists: true
    };
  } catch (error) {
    if (error.status === 404) {
      return null;
    }

    throw error;
  }
}

async function createDocument(env, collection, id, data) {
  return firestoreRequest(
    env,
    documentPath(collection, id),
    {
      method: "PATCH",
      headers: {
        "If-None-Match": "*"
      },
      body: JSON.stringify({
        fields: firestoreFields(data)
      })
    }
  );
}

async function setDocument(env, collection, id, data) {
  return firestoreRequest(
    env,
    documentPath(collection, id),
    {
      method: "PATCH",
      body: JSON.stringify({
        fields: firestoreFields(data)
      })
    }
  );
}

async function updateDocument(
  env,
  collection,
  id,
  data,
  updateTime = null
) {
  const fields = firestoreFields(data);

  const mask = Object.keys(data)
    .map(key => "updateMask.fieldPaths=" + encodeURIComponent(key))
    .join("&");

  let path = documentPath(collection, id);

  if (mask) {
    path += "?" + mask;
  }

  const headers = {};

  if (updateTime) {
    headers["If-Match"] = updateTime;
  }

  return firestoreRequest(env, path, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ fields })
  });
}

async function deleteDocument(env, collection, id) {
  return firestoreRequest(
    env,
    documentPath(collection, id),
    {
      method: "DELETE"
    }
  );
}

async function listDocuments(
  env,
  collection,
  pageSize = 500
) {
  const result = await firestoreRequest(
    env,
    "/" + safeId(collection) +
    "?pageSize=" + Math.min(pageSize, 1000)
  );

  return (result.documents || []).map(document => {
    const parts = document.name.split("/");

    return {
      id: parts[parts.length - 1],
      data: decodeFirestoreDocument(document),
      updateTime: document.updateTime || null
    };
  });
}

/* =========================================================
   FIRESTORE ATOMIC COMMIT
   ========================================================= */

async function firestoreCommit(env, writes) {
  if (!Array.isArray(writes) || writes.length === 0) {
    throw new Error("No database operations provided.");
  }

  if (writes.length > 400) {
    throw new Error("Too many database operations.");
  }

  const formatted = writes.map(write => {
    if (write.create) {
      return {
        update: {
          name:
            firestoreBase(env) +
            documentPath(
              write.create.collection,
              write.create.id
            ),
          fields: firestoreFields(write.create.data)
        },
        currentDocument: {
          exists: false
        }
      };
    }

    if (write.update) {
      const operation = {
        update: {
          name:
            firestoreBase(env) +
            documentPath(
              write.update.collection,
              write.update.id
            ),
          fields: firestoreFields(write.update.data)
        }
      };

      if (write.update.updateTime) {
        operation.currentDocument = {
          updateTime: write.update.updateTime
        };
      }

      return operation;
    }

    if (write.delete) {
      const operation = {
        delete:
          firestoreBase(env) +
          documentPath(
            write.delete.collection,
            write.delete.id
          )
      };

      if (write.delete.updateTime) {
        operation.currentDocument = {
          updateTime: write.delete.updateTime
        };
      }

      return operation;
    }

    throw new Error("Invalid database operation.");
  });

  return firestoreRequest(
    env,
    ":commit",
    {
      method: "POST",
      body: JSON.stringify({
        writes: formatted
      })
    }
  );
}

/* =========================================================
   FIREBASE PUBLIC SIGNING KEYS
   ========================================================= */

async function getFirebasePublicKeys() {
  if (
    cachedFirebaseKeys &&
    Date.now() < firebaseKeysExpiry
  ) {
    return cachedFirebaseKeys;
  }

  const response = await fetch(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
  );

  if (!response.ok) {
    throw new Error(
      "Unable to retrieve Firebase authentication keys."
    );
  }

  const result = await response.json();

  cachedFirebaseKeys = result.keys || [];
  firebaseKeysExpiry = Date.now() + 3600000;

  return cachedFirebaseKeys;
}

/* =========================================================
   FIREBASE ID TOKEN VERIFICATION
   ========================================================= */

function decodeJWTPart(part) {
  return JSON.parse(
    new TextDecoder().decode(
      base64urlDecode(part)
    )
  );
}

async function verifyFirebaseToken(token) {
  if (!token || typeof token !== "string") {
    throw new Error("Authentication token is missing.");
  }

  const pieces = token.split(".");

  if (pieces.length !== 3) {
    throw new Error("Invalid authentication token.");
  }

  const header = decodeJWTPart(pieces[0]);
  const claims = decodeJWTPart(pieces[1]);

  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("Invalid authentication algorithm.");
  }

  const now = Math.floor(Date.now() / 1000);

  if (
    claims.iss !==
      "https://securetoken.google.com/" + CONFIG.PROJECT_ID ||
    claims.aud !== CONFIG.PROJECT_ID ||
    !claims.sub ||
    claims.sub.length > 128 ||
    !claims.exp ||
    claims.exp <= now ||
    claims.iat > now + 60
  ) {
    throw new Error("Authentication token is expired or invalid.");
  }

  const keys = await getFirebasePublicKeys();

  const jwk = keys.find(
    key => key.kid === header.kid
  );

  if (!jwk) {
    throw new Error("Authentication signing key not found.");
  }

  const publicKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    {
      name: "RSASSA-PKCS1-v1_5",
      hash: "SHA-256"
    },
    false,
    ["verify"]
  );

  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    publicKey,
    base64urlDecode(pieces[2]),
    encoder.encode(pieces[0] + "." + pieces[1])
  );

  if (!valid) {
    throw new Error("Authentication token verification failed.");
  }

  return claims;
}

/* =========================================================
   AUTHENTICATED REQUEST
   ========================================================= */

async function authenticate(request) {
  const authorization =
    request.headers.get("Authorization") || "";

  if (!authorization.startsWith("Bearer ")) {
    throw new Error("Please sign in first.");
  }

  const token = authorization.slice(7).trim();

  const claims = await verifyFirebaseToken(token);

  return {
    uid: claims.sub,
    email: normalizeEmail(claims.email || ""),
    name: claims.name || "",
    claims
  };
}

/* =========================================================
   ADMIN AUTHORIZATION
   ========================================================= */

async function requireAdmin(env, user) {
  if (
    normalizeEmail(user.email) !==
    normalizeEmail(CONFIG.ADMIN_EMAIL)
  ) {
    throw new Error("Administrator access denied.");
  }

  const profile = await getDocument(
    env,
    "users",
    user.uid
  );

  if (
    profile &&
    profile.data.role &&
    profile.data.role !== "admin"
  ) {
    throw new Error("Administrator access denied.");
  }

  return true;
}

/* =========================================================
   MEMBER ACCOUNT HELPERS
   ========================================================= */

async function getMember(env, uid) {
  const document = await getDocument(
    env,
    "users",
    uid
  );

  if (!document) {
    throw new Error("Member account was not found.");
  }

  return document;
}

function memberBalances(user) {
  return {
    cashBalance: toNumber(user.cashBalance),
    pointsBalance: toNumber(user.pointsBalance),
    referralBalance: toNumber(user.referralBalance),
    entertainmentPoints:
      toNumber(user.entertainmentPoints)
  };
}

/* =========================================================
   MEMBER REGISTRATION
   ========================================================= */

async function registerMember(env, authUser, body) {
  const uid = safeId(authUser.uid);

  const existing = await getDocument(
    env,
    "users",
    uid
  );

  if (existing) {
    throw new Error("This account is already registered.");
  }

  const fullName = String(
    body.fullName || body.name || ""
  ).trim();

  const email = normalizeEmail(
    body.email || authUser.email
  );

  const phone = normalizePhone(body.phone);

  const sponsorCode = String(
    body.sponsorCode || body.referralCode || ""
  )
    .trim()
    .toUpperCase();

  if (fullName.length < 3) {
    throw new Error("Please enter your full name.");
  }

  if (!validEmail(email)) {
    throw new Error("Invalid email address.");
  }

  if (!validPhone(phone)) {
    throw new Error("Invalid DRC phone number.");
  }

  if (
    authUser.email &&
    email !== normalizeEmail(authUser.email)
  ) {
    throw new Error("Email does not match your login account.");
  }

  let sponsor = null;

  if (sponsorCode) {
    const referral = await getDocument(
      env,
      "referralCodes",
      sponsorCode
    );

    if (!referral) {
      throw new Error("Invalid referral code.");
    }

    sponsor = referral.data.uid;

    if (sponsor === uid) {
      throw new Error("You cannot refer yourself.");
    }

    const sponsorUser = await getDocument(
      env,
      "users",
      sponsor
    );

    if (
      !sponsorUser ||
      sponsorUser.data.status !== "active"
    ) {
      throw new Error("Referral sponsor is not active.");
    }
  }

  const referralCode =
    "GT" +
    crypto.randomUUID()
      .replace(/-/g, "")
      .slice(0, 10)
      .toUpperCase();

  const now = timestamp();

  const userData = {
    uid,
    fullName,
    name: fullName,
    email,
    phone,

    role: "member",

    status: "pending",
    paymentStatus: "unpaid",
    registrationStatus: "pending",

    registrationFee: CONFIG.REGISTRATION_FEE,

    referralCode,
    sponsorUid: sponsor || null,
    sponsorCode: sponsorCode || null,

    cashBalance: 0,
    pointsBalance: 0,
    entertainmentPoints: 0,
    referralBalance: 0,

    createdAt: now,
    updatedAt: now
  };

  const writes = [
    {
      create: {
        collection: "users",
        id: uid,
        data: userData
      }
    },
    {
      create: {
        collection: "referralCodes",
        id: referralCode,
        data: {
          uid,
          code: referralCode,
          createdAt: now
        }
      }
    }
  ];

  if (sponsor) {
    writes.push({
      create: {
        collection: "referrals",
        id: uid,
        data: {
          uid,
          sponsorUid: sponsor,
          sponsorCode,
          status: "pending",
          createdAt: now
        }
      }
    });
  }

  await firestoreCommit(env, writes);

  return {
    message: "Registration completed. Payment approval is required.",
    user: userData
  };
}

/* =========================================================
   MEMBER PROFILE
   ========================================================= */

async function getMemberProfile(env, authUser) {
  const document = await getMember(
    env,
    authUser.uid
  );

  return {
    user: {
      uid: authUser.uid,
      ...document.data
    },
    balances: memberBalances(document.data)
  };
}

/* =========================================================
   MEMBER DASHBOARD
   ========================================================= */

async function getMemberDashboard(env, authUser) {
  const document = await getMember(
    env,
    authUser.uid
  );

  const user = document.data;

  const tasks = await listDocuments(
    env,
    "tasks",
    500
  );

  const submissions = await listDocuments(
    env,
    "taskSubmissions",
    500
  );

  const referrals = await listDocuments(
    env,
    "referrals",
    500
  );

  const notifications = await listDocuments(
    env,
    "notifications",
    500
  );

  const mySubmissions = submissions.filter(
    item => item.data.uid === authUser.uid
  );

  const myReferrals = referrals.filter(
    item =>
      item.data.sponsorUid === authUser.uid
  );

  const myNotifications = notifications.filter(
    item =>
      !item.data.uid ||
      item.data.uid === authUser.uid
  );

  return {
    user: {
      uid: authUser.uid,
      ...user
    },

    profile: {
      fullName: user.fullName || user.name || "",
      email: user.email || authUser.email,
      phone: user.phone || "",
      referralCode: user.referralCode || "",
      status: user.status,
      paymentStatus: user.paymentStatus,
      registrationStatus: user.registrationStatus
    },

    balances: memberBalances(user),

    tasks: tasks
      .filter(item => item.data.active !== false)
      .map(item => ({
        id: item.id,
        ...item.data
      })),

    submissions: mySubmissions.map(item => ({
      id: item.id,
      ...item.data
    })),

    referrals: myReferrals.map(item => ({
      id: item.id,
      ...item.data
    })),

    notifications: myNotifications.map(item => ({
      id: item.id,
      ...item.data
    }))
  };
}

/* =========================================================
   END OF PART 2/4
   Continue with PART 3/4.
   ========================================================= *//* =========================================================
   GAEL TECH WORKER v13.1
   PART 3/4
   PAYMENTS, TASKS, REFERRALS AND WITHDRAWALS
   ========================================================= */

/* =========================================================
   REGISTRATION PAYMENT SUBMISSION
   ========================================================= */

async function submitRegistrationPayment(env, authUser, body) {
  const userDoc = await getMember(env, authUser.uid);
  const user = userDoc.data;

  if (user.registrationStatus === "approved") {
    throw new Error("Your registration is already approved.");
  }

  if (user.paymentStatus === "approved") {
    throw new Error("Your registration payment is already approved.");
  }

  const method = String(body.method || "").trim();
  const reference = String(body.reference || "").trim();
  const senderPhone = normalizePhone(body.phone || user.phone);

  const allowedMethods = [
    "Airtel Money",
    "M-Pesa",
    "Orange Money",
    "Afrimoney"
  ];

  if (!allowedMethods.includes(method)) {
    throw new Error("Invalid payment method.");
  }

  if (reference.length < 4 || reference.length > 100) {
    throw new Error("Invalid payment reference.");
  }

  const paymentId = makeId("REGPAY");
  const now = timestamp();

  const payment = {
    uid: authUser.uid,
    fullName: user.fullName || user.name || "",
    amount: CONFIG.REGISTRATION_FEE,
    currency: "FC",
    method,
    reference,
    phone: senderPhone,
    status: "pending",
    createdAt: now
  };

  await firestoreCommit(env, [
    {
      create: {
        collection: "registrationPayments",
        id: paymentId,
        data: payment
      }
    },
    {
      update: {
        collection: "users",
        id: authUser.uid,
        updateTime: userDoc.updateTime,
        data: {
          paymentStatus: "pending",
          registrationPaymentId: paymentId,
          updatedAt: now
        }
      }
    }
  ]);

  return {
    message: "Registration payment submitted for review.",
    paymentId,
    payment
  };
}

/* =========================================================
   DAILY TASK COUNTER
   ========================================================= */

function getDateKey() {
  return new Date().toISOString().slice(0, 10);
}

async function getTodaySubmissions(env, uid) {
  const all = await listDocuments(
    env,
    "taskSubmissions",
    1000
  );

  const today = getDateKey();

  return all.filter(item => {
    const data = item.data;

    return (
      data.uid === uid &&
      String(data.createdAt || "").slice(0, 10) === today
    );
  });
}

/* =========================================================
   TASK SUBMISSION
   ========================================================= */

async function submitTask(env, authUser, body) {
  const userDoc = await getMember(env, authUser.uid);
  const user = userDoc.data;

  if (
    user.status !== "active" ||
    user.paymentStatus !== "approved" ||
    user.registrationStatus !== "approved"
  ) {
    throw new Error("Your account is not active.");
  }

  const taskId = safeId(body.taskId);

  const taskDoc = await getDocument(
    env,
    "tasks",
    taskId
  );

  if (!taskDoc || taskDoc.data.active === false) {
    throw new Error("This task is unavailable.");
  }

  const task = taskDoc.data;

  const todaySubmissions = await getTodaySubmissions(
    env,
    authUser.uid
  );

  if (todaySubmissions.length >= CONFIG.DAILY_TASK_LIMIT) {
    throw new Error("You have reached your daily task limit.");
  }

  const duplicate = todaySubmissions.some(item =>
    item.data.taskId === taskId &&
    ["pending", "approved"].includes(item.data.status)
  );

  if (duplicate) {
    throw new Error("You have already submitted this task today.");
  }

  const submissionId = makeId("TASK");
  const now = timestamp();

  const submission = {
    uid: authUser.uid,
    taskId,
    taskTitle: task.title || task.name || "Task",
    category: task.category || "general",
    reward: CONFIG.TASK_REWARD,
    status: "pending",
    createdAt: now
  };

  await createDocument(
    env,
    "taskSubmissions",
    submissionId,
    submission
  );

  return {
    message: "Task submitted for review.",
    submissionId,
    submission
  };
}

/* =========================================================
   REFERRAL COMMISSION PROCESSING
   ========================================================= */

async function buildReferralCommissionWrites(
  env,
  newUserId,
  newUser,
  now
) {
  const writes = [];
  const visited = new Set([newUserId]);

  let sponsorUid = newUser.sponsorUid || null;

  for (
    let level = 1;
    level <= CONFIG.REFERRAL_COMMISSIONS.length;
    level++
  ) {
    if (!sponsorUid || visited.has(sponsorUid)) {
      break;
    }

    visited.add(sponsorUid);

    const sponsorDoc = await getDocument(
      env,
      "users",
      sponsorUid
    );

    if (!sponsorDoc) {
      break;
    }

    const sponsor = sponsorDoc.data;

    if (sponsor.status !== "active") {
      break;
    }

    const amount = CONFIG.REFERRAL_COMMISSIONS[level - 1];

    const commissionId =
      "REF_" + newUserId + "_L" + level;

    const existing = await getDocument(
      env,
      "referralCommissions",
      commissionId
    );

    if (!existing) {
      writes.push({
        create: {
          collection: "referralCommissions",
          id: commissionId,
          data: {
            uid: sponsorUid,
            referredUid: newUserId,
            level,
            amount,
            currency: "FC",
            status: "credited",
            createdAt: now
          }
        }
      });

      writes.push({
        update: {
          collection: "users",
          id: sponsorUid,
          updateTime: sponsorDoc.updateTime,
          data: {
            referralBalance:
              toNumber(sponsor.referralBalance) + amount,

            cashBalance:
              toNumber(sponsor.cashBalance) + amount,

            updatedAt: now
          }
        }
      });

      const transactionId =
        "REF_TX_" + newUserId + "_L" + level;

      writes.push({
        create: {
          collection: "transactions",
          id: transactionId,
          data: {
            uid: sponsorUid,
            type: "referral_commission",
            amount,
            currency: "FC",
            level,
            referredUid: newUserId,
            createdAt: now
          }
        }
      });
    }

    sponsorUid = sponsor.sponsorUid || null;
  }

  return writes;
}

/* =========================================================
   ADMIN: REVIEW REGISTRATION PAYMENT
   ========================================================= */

async function reviewRegistrationPayment(
  env,
  paymentId,
  action,
  admin
) {
  const paymentDoc = await getDocument(
    env,
    "registrationPayments",
    paymentId
  );

  if (!paymentDoc) {
    throw new Error("Registration payment not found.");
  }

  const payment = paymentDoc.data;

  if (payment.status !== "pending") {
    throw new Error("This payment has already been reviewed.");
  }

  const userDoc = await getMember(env, payment.uid);
  const now = timestamp();

  if (action === "reject") {
    await firestoreCommit(env, [
      {
        update: {
          collection: "registrationPayments",
          id: paymentId,
          updateTime: paymentDoc.updateTime,
          data: {
            status: "rejected",
            reviewedBy: admin.email,
            reviewedAt: now
          }
        }
      },
      {
        update: {
          collection: "users",
          id: payment.uid,
          updateTime: userDoc.updateTime,
          data: {
            paymentStatus: "rejected",
            status: "pending",
            updatedAt: now
          }
        }
      }
    ]);

    return {
      message: "Registration payment rejected."
    };
  }

  if (action !== "approve") {
    throw new Error("Invalid payment review action.");
  }

  const user = userDoc.data;

  if (
    user.paymentStatus === "approved" ||
    user.registrationStatus === "approved"
  ) {
    throw new Error("Registration has already been approved.");
  }

  const writes = [
    {
      update: {
        collection: "registrationPayments",
        id: paymentId,
        updateTime: paymentDoc.updateTime,
        data: {
          status: "approved",
          reviewedBy: admin.email,
          reviewedAt: now
        }
      }
    },
    {
      update: {
        collection: "users",
        id: payment.uid,
        updateTime: userDoc.updateTime,
        data: {
          status: "active",
          paymentStatus: "approved",
          registrationStatus: "approved",
          activatedAt: now,
          updatedAt: now
        }
      }
    }
  ];

  const referralWrites = await buildReferralCommissionWrites(
    env,
    payment.uid,
    user,
    now
  );

  writes.push(...referralWrites);

  await firestoreCommit(env, writes);

  return {
    message: "Registration approved and account activated."
  };
}

/* =========================================================
   ADMIN: REVIEW TASK SUBMISSION
   ========================================================= */

async function reviewTaskSubmission(
  env,
  submissionId,
  action,
  admin
) {
  const submissionDoc = await getDocument(
    env,
    "taskSubmissions",
    submissionId
  );

  if (!submissionDoc) {
    throw new Error("Task submission not found.");
  }

  const submission = submissionDoc.data;

  if (submission.status !== "pending") {
    throw new Error("Task submission has already been reviewed.");
  }

  const userDoc = await getMember(env, submission.uid);
  const user = userDoc.data;
  const now = timestamp();

  if (action === "reject") {
    await updateDocument(
      env,
      "taskSubmissions",
      submissionId,
      {
        status: "rejected",
        reviewedBy: admin.email,
        reviewedAt: now
      },
      submissionDoc.updateTime
    );

    return {
      message: "Task submission rejected."
    };
  }

  if (action !== "approve") {
    throw new Error("Invalid task review action.");
  }

  const reward = CONFIG.TASK_REWARD;

  const newPoints =
    toNumber(user.pointsBalance) + reward;

  const ledgerId = "TASK_REWARD_" + submissionId;

  await firestoreCommit(env, [
    {
      update: {
        collection: "taskSubmissions",
        id: submissionId,
        updateTime: submissionDoc.updateTime,
        data: {
          status: "approved",
          reward,
          reviewedBy: admin.email,
          reviewedAt: now
        }
      }
    },
    {
      update: {
        collection: "users",
        id: submission.uid,
        updateTime: userDoc.updateTime,
        data: {
          pointsBalance: newPoints,
          entertainmentPoints:
            toNumber(user.entertainmentPoints) + reward,
          updatedAt: now
        }
      }
    },
    {
      create: {
        collection: "pointsLedger",
        id: ledgerId,
        data: {
          uid: submission.uid,
          submissionId,
          amount: reward,
          type: "task_reward",
          createdAt: now
        }
      }
    }
  ]);

  return {
    message: "Task approved.",
    pointsAwarded: reward
  };
}

/* =========================================================
   WITHDRAWAL REQUEST
   ========================================================= */

async function submitWithdrawal(env, authUser, body) {
  const userDoc = await getMember(env, authUser.uid);
  const user = userDoc.data;

  if (
    user.status !== "active" ||
    user.paymentStatus !== "approved"
  ) {
    throw new Error("Your account is not active.");
  }

  const amount = Number(body.amount);

  if (
    !Number.isFinite(amount) ||
    amount < CONFIG.MIN_WITHDRAWAL ||
    !Number.isInteger(amount)
  ) {
    throw new Error(
      "Minimum withdrawal is 10,000 FC."
    );
  }

  const method = String(body.method || "").trim();
  const phone = normalizePhone(body.phone || user.phone);

  const allowedMethods = [
    "Airtel Money",
    "M-Pesa",
    "Orange Money",
    "Afrimoney"
  ];

  if (!allowedMethods.includes(method)) {
    throw new Error("Invalid withdrawal method.");
  }

  if (!validPhone(phone)) {
    throw new Error("Invalid withdrawal phone number.");
  }

  const balance = toNumber(user.cashBalance);

  if (balance < amount) {
    throw new Error("Insufficient wallet balance.");
  }

  const withdrawalId = makeId("WITHDRAW");
  const now = timestamp();

  await firestoreCommit(env, [
    {
      update: {
        collection: "users",
        id: authUser.uid,
        updateTime: userDoc.updateTime,
        data: {
          cashBalance: balance - amount,
          updatedAt: now
        }
      }
    },
    {
      create: {
        collection: "withdrawals",
        id: withdrawalId,
        data: {
          uid: authUser.uid,
          amount,
          currency: "FC",
          method,
          phone,
          status: "pending",
          createdAt: now
        }
      }
    },
    {
      create: {
        collection: "transactions",
        id: "WITHDRAW_TX_" + withdrawalId,
        data: {
          uid: authUser.uid,
          type: "withdrawal_request",
          amount: -amount,
          currency: "FC",
          status: "pending",
          withdrawalId,
          createdAt: now
        }
      }
    }
  ]);

  return {
    message: "Withdrawal request submitted.",
    withdrawalId,
    amount
  };
}

/* =========================================================
   ADMIN: REVIEW WITHDRAWAL
   ========================================================= */

async function reviewWithdrawal(
  env,
  withdrawalId,
  action,
  body,
  admin
) {
  const withdrawalDoc = await getDocument(
    env,
    "withdrawals",
    withdrawalId
  );

  if (!withdrawalDoc) {
    throw new Error("Withdrawal request not found.");
  }

  const withdrawal = withdrawalDoc.data;

  if (withdrawal.status !== "pending") {
    throw new Error("Withdrawal has already been reviewed.");
  }

  const userDoc = await getMember(env, withdrawal.uid);
  const user = userDoc.data;
  const now = timestamp();

  const transactionId = "WITHDRAW_TX_" + withdrawalId;

  const transactionDoc = await getDocument(
    env,
    "transactions",
    transactionId
  );

  if (action === "reject") {
    const writes = [
      {
        update: {
          collection: "withdrawals",
          id: withdrawalId,
          updateTime: withdrawalDoc.updateTime,
          data: {
            status: "rejected",
            reviewedBy: admin.email,
            reviewedAt: now,
            reason: String(body.reason || "")
          }
        }
      },
      {
        update: {
          collection: "users",
          id: withdrawal.uid,
          updateTime: userDoc.updateTime,
          data: {
            cashBalance:
              toNumber(user.cashBalance) +
              toNumber(withdrawal.amount),
            updatedAt: now
          }
        }
      }
    ];

    if (transactionDoc) {
      writes.push({
        update: {
          collection: "transactions",
          id: transactionId,
          updateTime: transactionDoc.updateTime,
          data: {
            status: "rejected",
            updatedAt: now
          }
        }
      });
    }

    await firestoreCommit(env, writes);

    return {
      message: "Withdrawal rejected and balance refunded."
    };
  }

  if (action === "approve") {
    const reference = String(
      body.transferReference || ""
    ).trim();

    const transferCompleted =
      body.transferCompleted === true;

    if (transferCompleted && reference.length < 3) {
      throw new Error(
        "Enter the actual mobile money transfer reference."
      );
    }

    const status = transferCompleted
      ? "paid"
      : "approved";

    const writes = [
      {
        update: {
          collection: "withdrawals",
          id: withdrawalId,
          updateTime: withdrawalDoc.updateTime,
          data: {
            status,
            reviewedBy: admin.email,
            reviewedAt: now,
            transferReference:
              transferCompleted ? reference : "",
            paidAt: transferCompleted ? now : null,
            updatedAt: now
          }
        }
      }
    ];

    if (transactionDoc) {
      writes.push({
        update: {
          collection: "transactions",
          id: transactionId,
          updateTime: transactionDoc.updateTime,
          data: {
            status,
            transferReference:
              transferCompleted ? reference : "",
            updatedAt: now
          }
        }
      });
    }

    await firestoreCommit(env, writes);

    return {
      message: transferCompleted
        ? "Withdrawal marked as paid."
        : "Withdrawal approved. Transfer is still pending."
    };
  }

  throw new Error("Invalid withdrawal action.");
}

/* =========================================================
   END OF PART 3/4
   Continue with PART 4/4.
   ========================================================= *//* =========================================================
   GAEL TECH WORKER v13.1
   PART 4/4
   ADMIN PANEL, API ROUTES AND FINAL EXPORT
   ========================================================= */

/* =========================================================
   ADMIN OVERVIEW
   ========================================================= */

async function adminOverview(env) {
  const users = await listDocuments(env, "users", 1000);
  const payments = await listDocuments(env, "registrationPayments", 1000);
  const withdrawals = await listDocuments(env, "withdrawals", 1000);
  const referrals = await listDocuments(env, "referrals", 1000);
  const deposits = await listDocuments(env, "deposits", 1000);
  const submissions = await listDocuments(env, "taskSubmissions", 1000);

  const total = users.length;

  return {
    statistics: {
      totalUsers: total,
      activeUsers: users.filter(x => x.data.status === "active").length,
      pendingUsers: users.filter(x => x.data.status === "pending").length,
      suspendedUsers: users.filter(x => x.data.status === "suspended").length,

      totalReferrals: referrals.length,

      pendingRegistrationPayments:
        payments.filter(x => x.data.status === "pending").length,

      pendingWithdrawals:
        withdrawals.filter(x => x.data.status === "pending").length,

      pendingDeposits:
        deposits.filter(x => x.data.status === "pending").length,

      pendingTasks:
        submissions.filter(x => x.data.status === "pending").length
    },

    users: users.slice(0, 20).map(x => ({
      id: x.id,
      ...x.data
    })),

    recentPayments: payments.slice(0, 20).map(x => ({
      id: x.id,
      ...x.data
    })),

    recentWithdrawals: withdrawals.slice(0, 20).map(x => ({
      id: x.id,
      ...x.data
    }))
  };
}

/* =========================================================
   ADMIN COLLECTION ACCESS
   ========================================================= */

const ADMIN_COLLECTIONS = [
  "users",
  "registrationPayments",
  "payments",
  "deposits",
  "withdrawals",
  "referrals",
  "referralCommissions",
  "transactions",
  "pointsLedger",
  "taskSubmissions",
  "tasks",
  "notifications",
  "adminLogs"
];

async function adminCollection(env, collection) {
  if (!ADMIN_COLLECTIONS.includes(collection)) {
    throw new Error("Unknown admin collection.");
  }

  const documents = await listDocuments(
    env,
    collection,
    1000
  );

  return documents.map(item => ({
    id: item.id,
    ...item.data
  }));
}

/* =========================================================
   ADMIN ACTIVITY LOG
   ========================================================= */

async function writeAdminLog(
  env,
  admin,
  action,
  targetId,
  details = {}
) {
  const id = makeId("LOG");

  await createDocument(
    env,
    "adminLogs",
    id,
    {
      adminUid: admin.uid,
      adminEmail: admin.email,
      action,
      targetId: targetId || "",
      details,
      createdAt: timestamp()
    }
  );
}

/* =========================================================
   ADMIN USER STATUS
   ========================================================= */

async function updateUserStatus(
  env,
  uid,
  action,
  admin
) {
  const userDoc = await getMember(env, uid);

  let status;

  if (action === "suspend") {
    status = "suspended";
  } else if (action === "restore") {
    if (
      userDoc.data.paymentStatus !== "approved" ||
      userDoc.data.registrationStatus !== "approved"
    ) {
      throw new Error(
        "Only fully approved accounts can be restored."
      );
    }

    status = "active";
  } else {
    throw new Error("Invalid user status action.");
  }

  await updateDocument(
    env,
    "users",
    uid,
    {
      status,
      updatedAt: timestamp()
    },
    userDoc.updateTime
  );

  await writeAdminLog(
    env,
    admin,
    "user_" + action,
    uid
  );

  return {
    message: "User status updated.",
    status
  };
}

/* =========================================================
   ADMIN DEPOSIT REVIEW
   ========================================================= */

async function reviewDeposit(
  env,
  depositId,
  action,
  admin
) {
  const depositDoc = await getDocument(
    env,
    "deposits",
    depositId
  );

  if (!depositDoc) {
    throw new Error("Deposit not found.");
  }

  const deposit = depositDoc.data;

  if (deposit.status !== "pending") {
    throw new Error("Deposit has already been reviewed.");
  }

  const userDoc = await getMember(env, deposit.uid);
  const user = userDoc.data;
  const now = timestamp();

  if (action === "reject") {
    await updateDocument(
      env,
      "deposits",
      depositId,
      {
        status: "rejected",
        reviewedBy: admin.email,
        reviewedAt: now
      },
      depositDoc.updateTime
    );

    return {
      message: "Deposit rejected."
    };
  }

  if (action !== "approve") {
    throw new Error("Invalid deposit action.");
  }

  const amount = Number(deposit.amount);

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Invalid deposit amount.");
  }

  const transactionId = "DEPOSIT_TX_" + depositId;

  await firestoreCommit(env, [
    {
      update: {
        collection: "deposits",
        id: depositId,
        updateTime: depositDoc.updateTime,
        data: {
          status: "approved",
          reviewedBy: admin.email,
          reviewedAt: now
        }
      }
    },
    {
      update: {
        collection: "users",
        id: deposit.uid,
        updateTime: userDoc.updateTime,
        data: {
          cashBalance:
            toNumber(user.cashBalance) + amount,
          updatedAt: now
        }
      }
    },
    {
      create: {
        collection: "transactions",
        id: transactionId,
        data: {
          uid: deposit.uid,
          type: "deposit",
          amount,
          currency: "FC",
          status: "approved",
          depositId,
          createdAt: now
        }
      }
    }
  ]);

  return {
    message: "Deposit approved and wallet credited."
  };
}

/* =========================================================
   MEMBER DEPOSIT SUBMISSION
   ========================================================= */

async function submitDeposit(env, authUser, body) {
  const userDoc = await getMember(env, authUser.uid);

  if (userDoc.data.status !== "active") {
    throw new Error("Your account is not active.");
  }

  const amount = Number(body.amount);
  const method = String(body.method || "").trim();
  const reference = String(body.reference || "").trim();

  const methods = [
    "Airtel Money",
    "M-Pesa",
    "Orange Money",
    "Afrimoney"
  ];

  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error("Invalid deposit amount.");
  }

  if (!methods.includes(method)) {
    throw new Error("Invalid deposit method.");
  }

  if (reference.length < 4) {
    throw new Error("Enter a valid payment reference.");
  }

  const id = makeId("DEPOSIT");

  await createDocument(
    env,
    "deposits",
    id,
    {
      uid: authUser.uid,
      amount,
      currency: "FC",
      method,
      reference,
      status: "pending",
      createdAt: timestamp()
    }
  );

  return {
    message: "Deposit submitted for review.",
    depositId: id
  };
}

/* =========================================================
   MEMBER NOTIFICATIONS
   ========================================================= */

async function markNotificationRead(
  env,
  authUser,
  notificationId
) {
  const notification = await getDocument(
    env,
    "notifications",
    notificationId
  );

  if (!notification) {
    throw new Error("Notification not found.");
  }

  if (
    notification.data.uid &&
    notification.data.uid !== authUser.uid
  ) {
    throw new Error("Access denied.");
  }

  await updateDocument(
    env,
    "notifications",
    notificationId,
    {
      read: true,
      readAt: timestamp()
    },
    notification.updateTime
  );

  return {
    message: "Notification marked as read."
  };
}

/* =========================================================
   ADMIN CREATE NOTIFICATION
   ========================================================= */

async function createNotification(env, body, admin) {
  const title = String(body.title || "").trim();
  const message = String(body.message || "").trim();
  const uid = body.uid ? safeId(body.uid) : null;

  if (!title || !message) {
    throw new Error("Title and message are required.");
  }

  const id = makeId("NOTICE");

  await createDocument(
    env,
    "notifications",
    id,
    {
      title,
      message,
      uid,
      read: false,
      createdBy: admin.email,
      createdAt: timestamp()
    }
  );

  return {
    message: "Notification created.",
    notificationId: id
  };
}

/* =========================================================
   ADMIN CREATE OR UPDATE TASK
   ========================================================= */

async function saveTask(env, body, admin) {
  const title = String(body.title || "").trim();

  if (!title) {
    throw new Error("Task title is required.");
  }

  const id = body.id
    ? safeId(body.id)
    : makeId("TASK");

  const data = {
    title,
    description: String(body.description || ""),
    category: String(body.category || "general"),
    reward: CONFIG.TASK_REWARD,
    active: body.active !== false,
    updatedBy: admin.email,
    updatedAt: timestamp()
  };

  const existing = await getDocument(env, "tasks", id);

  if (existing) {
    await updateDocument(
      env,
      "tasks",
      id,
      data,
      existing.updateTime
    );
  } else {
    await createDocument(env, "tasks", id, {
      ...data,
      createdAt: timestamp()
    });
  }

  return {
    message: "Task saved.",
    taskId: id
  };
}

/* =========================================================
   ADMIN ROUTER
   ========================================================= */

async function adminRouter(
  request,
  env,
  authUser,
  url,
  method
) {
  await requireAdmin(env, authUser);

  const path = url.pathname;
  const parts = path.split("/").filter(Boolean);

  if (method === "GET" && path === "/admin/overview") {
    return successResponse(
      await adminOverview(env),
      request
    );
  }

  if (method === "GET" && path === "/admin/health") {
    return successResponse({
      administrator: authUser.email,
      version: CONFIG.VERSION
    }, request);
  }

  if (
    method === "GET" &&
    parts.length === 2 &&
    parts[0] === "admin"
  ) {
    const collection = parts[1];

    return successResponse({
      items: await adminCollection(env, collection)
    }, request);
  }

  if (method === "POST") {
    const body = await readJSON(request);

    if (
      parts[0] === "admin" &&
      parts[1] === "registration-payments" &&
      parts[2] &&
      parts[3]
    ) {
      const result = await reviewRegistrationPayment(
        env,
        safeId(parts[2]),
        parts[3],
        authUser
      );

      await writeAdminLog(
        env,
        authUser,
        "registration_payment_" + parts[3],
        parts[2]
      );

      return successResponse(result, request);
    }

    if (
      parts[0] === "admin" &&
      parts[1] === "tasks" &&
      parts[2] &&
      parts[3] === "review"
    ) {
      const result = await reviewTaskSubmission(
        env,
        safeId(parts[2]),
        body.action,
        authUser
      );

      await writeAdminLog(
        env,
        authUser,
        "task_" + body.action,
        parts[2]
      );

      return successResponse(result, request);
    }

    if (
      parts[0] === "admin" &&
      parts[1] === "withdrawals" &&
      parts[2] &&
      parts[3]
    ) {
      const result = await reviewWithdrawal(
        env,
        safeId(parts[2]),
        parts[3],
        body,
        authUser
      );

      await writeAdminLog(
        env,
        authUser,
        "withdrawal_" + parts[3],
        parts[2]
      );

      return successResponse(result, request);
    }

    if (
      parts[0] === "admin" &&
      parts[1] === "deposits" &&
      parts[2] &&
      parts[3]
    ) {
      const result = await reviewDeposit(
        env,
        safeId(parts[2]),
        parts[3],
        authUser
      );

      await writeAdminLog(
        env,
        authUser,
        "deposit_" + parts[3],
        parts[2]
      );

      return successResponse(result, request);
    }

    if (
      parts[0] === "admin" &&
      parts[1] === "users" &&
      parts[2] &&
      parts[3]
    ) {
      const result = await updateUserStatus(
        env,
        safeId(parts[2]),
        parts[3],
        authUser
      );

      return successResponse(result, request);
    }

    if (path === "/admin/tasks/save") {
      const result = await saveTask(
        env,
        body,
        authUser
      );

      await writeAdminLog(
        env,
        authUser,
        "task_saved",
        result.taskId
      );

      return successResponse(result, request);
    }

    if (path === "/admin/notifications/create") {
      const result = await createNotification(
        env,
        body,
        authUser
      );

      await writeAdminLog(
        env,
        authUser,
        "notification_created",
        result.notificationId
      );

      return successResponse(result, request);
    }
  }

  return errorResponse(
    "Admin route not found.",
    404,
    request
  );
}

/* =========================================================
   MEMBER ROUTER
   ========================================================= */

async function memberRouter(
  request,
  env,
  authUser,
  url,
  method
) {
  const path = url.pathname;

  if (method === "POST" &&
      (path === "/register" || path === "/member/register")) {
    const body = await readJSON(request);

    return successResponse(
      await registerMember(env, authUser, body),
      request
    );
  }

  if (method === "GET" &&
      (path === "/member" ||
       path === "/member/dashboard")) {
    return successResponse(
      await getMemberDashboard(env, authUser),
      request
    );
  }

  if (method === "GET" && path === "/member/profile") {
    return successResponse(
      await getMemberProfile(env, authUser),
      request
    );
  }

  if (
    method === "POST" &&
    (path === "/registration-payment/submit" ||
     path === "/registration-payments/submit")
  ) {
    const body = await readJSON(request);

    return successResponse(
      await submitRegistrationPayment(
        env,
        authUser,
        body
      ),
      request
    );
  }

  if (
    method === "POST" &&
    (path === "/tasks/submit" ||
     path === "/task-submissions")
  ) {
    const body = await readJSON(request);

    return successResponse(
      await submitTask(env, authUser, body),
      request
    );
  }

  if (method === "GET" &&
      (path === "/tasks" || path === "/member/tasks")) {
    const tasks = await listDocuments(env, "tasks", 500);

    return successResponse({
      tasks: tasks
        .filter(item => item.data.active !== false)
        .map(item => ({
          id: item.id,
          ...item.data
        }))
    }, request);
  }

  if (method === "GET" && path === "/referrals") {
    const referrals = await listDocuments(env, "referrals", 1000);

    return successResponse({
      referrals: referrals
        .filter(item =>
          item.data.sponsorUid === authUser.uid
        )
        .map(item => ({
          id: item.id,
          ...item.data
        }))
    }, request);
  }

  if (method === "GET" &&
      (path === "/transactions" || path === "/activities")) {
    const transactions = await listDocuments(
      env,
      "transactions",
      1000
    );

    return successResponse({
      transactions: transactions
        .filter(item => item.data.uid === authUser.uid)
        .map(item => ({
          id: item.id,
          ...item.data
        }))
    }, request);
  }

  if (method === "POST" && path === "/deposits") {
    const body = await readJSON(request);

    return successResponse(
      await submitDeposit(env, authUser, body),
      request
    );
  }

  if (method === "POST" && path === "/withdrawals") {
    const body = await readJSON(request);

    return successResponse(
      await submitWithdrawal(env, authUser, body),
      request
    );
  }

  if (method === "GET" && path === "/notifications") {
    const notifications = await listDocuments(
      env,
      "notifications",
      1000
    );

    return successResponse({
      notifications: notifications
        .filter(item =>
          !item.data.uid ||
          item.data.uid === authUser.uid
        )
        .map(item => ({
          id: item.id,
          ...item.data
        }))
    }, request);
  }

  if (
    method === "POST" &&
    path.startsWith("/notifications/") &&
    path.endsWith("/read")
  ) {
    const parts = path.split("/").filter(Boolean);
    const notificationId = safeId(parts[1]);

    return successResponse(
      await markNotificationRead(
        env,
        authUser,
        notificationId
      ),
      request
    );
  }

  return errorResponse(
    "Member route not found.",
    404,
    request
  );
}

/* =========================================================
   MAIN WORKER
   ========================================================= */

const worker = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(request)
      });
    }

    const origin = request.headers.get("Origin") || "";

    if (
      origin &&
      !CONFIG.ALLOWED_ORIGINS.includes(origin)
    ) {
      return errorResponse(
        "Origin not allowed.",
        403,
        request
      );
    }

    if (method === "GET" && path === "/health") {
      return successResponse({
        service: "GAEL TECH API",
        version: CONFIG.VERSION,
        features: [
          "firebase-authentication",
          "email-verification-not-required",
          "phone-verification-not-required",
          "member-registration",
          "member-profile",
          "member-dashboard",
          "registration-payment-submission",
          "registration-payment-review",
          "task-submissions",
          "task-review",
          "daily-task-limit",
          "points-ledger",
          "referral-commissions",
          "deposit-requests",
          "deposit-review",
          "withdrawal-requests",
          "withdrawal-review",
          "admin-overview",
          "admin-user-management",
          "admin-notifications",
          "admin-activity-logs"
        ]
      }, request);
    }

    if (method !== "GET" && method !== "POST" &&
        method !== "PATCH") {
      return errorResponse(
        "Method not allowed.",
        405,
        request
      );
    }

    try {
      const authUser = await authenticate(request);

      if (path.startsWith("/admin/")) {
        return await adminRouter(
          request,
          env,
          authUser,
          url,
          method
        );
      }

      return await memberRouter(
        request,
        env,
        authUser,
        url,
        method
      );

    } catch (error) {
      const message = error.message ||
        "An unexpected server error occurred.";

      const status =
        error.status ||
        (
          message.includes("sign in") ||
          message.includes("token") ||
          message.includes("Authentication")
            ? 401
            : message.includes("Administrator access denied")
              ? 403
              : 400
        );

      return errorResponse(
        message,
        status,
        request
      );
    }
  }
};

export default worker;

/* ================
