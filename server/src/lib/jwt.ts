import jwt from "jsonwebtoken";

const secret = process.env.JWT_SECRET;
if (!secret && process.env.NODE_ENV !== "test") {
  console.warn("JWT_SECRET is not set; using insecure default for development only");
}

const effectiveSecret = secret ?? "dev-only-insecure-secret";

export type JwtPayload = { sub: string; email: string };

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, effectiveSecret, { expiresIn: "7d" });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, effectiveSecret) as JwtPayload;
}
