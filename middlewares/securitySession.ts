import crypto from "crypto";
import geoip from "geoip-lite";

export const extractDeviceMetadata = (req: any) => {
  const userAgent = req.headers["user-agent"] || "unknown";
  const headerDeviceName = req.headers["x-device-name"];
  const rawIp =
    (req.headers["x-forwarded-for"] as string) || req.ip || "127.0.0.1";
  const firstIp = rawIp.split(",")[0].trim();

  const deviceId = crypto
    .createHash("md5")
    .update(userAgent + firstIp)
    .digest("hex");

  const geo = geoip.lookup(firstIp);
  const location = geo ? `${geo.city || ""}, ${geo.country}`.replace(/^,\s*/, "") : "Lagos, Nigeria";

  return {
    deviceId,
    deviceName:
      headerDeviceName && headerDeviceName !== "undefined"
        ? String(headerDeviceName)
        : userAgent.slice(0, 60),
    location,
    ipAddress: firstIp,
  };
};
