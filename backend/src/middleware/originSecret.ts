import { timingSafeEqual } from "crypto";
import { RequestHandler } from "express";

export const ORIGIN_SECRET_HEADER = "x-origin-verify";

/**
 * CloudFrontがオリジンへのリクエストに付与する秘密ヘッダーを照合し、
 * API Gatewayへの直接アクセス（CloudFrontのBasic認証を経由しないアクセス）を拒否する。
 */
export function requireOriginSecret(secret: string): RequestHandler {
  const expected = Buffer.from(secret);

  return (req, res, next) => {
    const actual = Buffer.from(req.get(ORIGIN_SECRET_HEADER) ?? "");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      return res.status(403).json({ error: { code: "FORBIDDEN", message: "forbidden" } });
    }
    next();
  };
}
