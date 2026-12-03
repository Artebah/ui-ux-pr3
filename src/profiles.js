const profileKey = email => "easyrecipe-profile:" + email;
const sessionKey = "easyrecipe-session";

function readProfile(email) {
  return JSON.parse(localStorage.getItem(profileKey(email)) || "null");
}

export function currentProfile() {
  try {
    const email = sessionStorage.getItem(sessionKey);
    const profile = email && readProfile(email);
    return profile ? {email, name: profile.name} : null;
  } catch {
    return null;
  }
}

async function derivePassword(password, salt) {
  if (!globalThis.crypto?.subtle) throw new Error("Відкрийте сайт через HTTPS або localhost.");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({name: "PBKDF2", hash: "SHA-256", salt, iterations: 600000}, key, 256);
  return Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function authenticate({email, password, name, registration}) {
  email = email.trim().toLowerCase();
  if (registration) {
    if (!name.trim() || password.length < 8) throw new Error("Вкажіть ім’я та пароль від 8 символів.");
    if (readProfile(email)) throw new Error("Профіль із цією поштою вже існує.");
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const verifier = await derivePassword(password, salt);
    if (readProfile(email)) throw new Error("Профіль із цією поштою вже існує.");
    localStorage.setItem(profileKey(email), JSON.stringify({name: name.trim(), salt: [...salt], verifier}));
  } else {
    const profile = readProfile(email);
    if (!profile || profile.verifier !== await derivePassword(password, new Uint8Array(profile.salt))) {
      throw new Error("Неправильна пошта або пароль.");
    }
  }
  sessionStorage.setItem(sessionKey, email);
  return currentProfile();
}

export function signOut() {
  sessionStorage.removeItem(sessionKey);
}
