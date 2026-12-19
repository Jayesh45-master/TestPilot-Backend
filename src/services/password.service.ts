import { hash, verify } from "@node-rs/argon2";

const HASH_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

export async function hashPassword(password: string): Promise<string> {
  return hash(password, HASH_OPTIONS);
}

export async function verifyPassword(hashValue: string, password: string): Promise<boolean> {
  return verify(hashValue, password);
}

// Used to keep timing consistent when the email doesn't exist.
const DUMMY_HASH = "$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHQxMjM0NTY$abcdefghijklmnopqrstuvwxyzabcdefghijklmnop";

export async function verifyDummyPassword(): Promise<void> {
  try {
    await verify(DUMMY_HASH, "dummy-password-123");
  } catch {
    // expected to fail; this only exists to burn CPU time comparably to a real verify
  }
}
