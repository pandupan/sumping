import { execFileSync } from "node:child_process";
import { X509Certificate } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:https";
import { hostname, networkInterfaces } from "node:os";
import { resolve } from "node:path";
import next from "next";

if (existsSync(".env")) process.loadEnvFile(".env");
const port = Number(process.env.SUMPING_HTTPS_PORT || 3443);
const host = hostname();
const ips = [
  ...new Set(
    Object.values(networkInterfaces())
      .flat()
      .filter(
        (ip) =>
          ip?.family === "IPv4" &&
          !ip.internal &&
          !ip.address.startsWith("169.254."),
      )
      .map((ip) => ip.address),
  ),
];
const dir = resolve("certificates");
mkdirSync(dir, { recursive: true });
const file = (name) => resolve(dir, name);
const openssl =
  process.env.OPENSSL_BIN ||
  (existsSync("C:/xampp/apache/bin/openssl.exe")
    ? "C:/xampp/apache/bin/openssl.exe"
    : "openssl");
const run = (args) =>
  execFileSync(openssl, args, {
    cwd: dir,
    stdio: ["ignore", "ignore", "pipe"],
  });
const config = [
  "[req]",
  "distinguished_name = dn",
  "[dn]",
  "[ca]",
  "basicConstraints=critical,CA:TRUE,pathlen:0",
  "keyUsage=critical,keyCertSign,cRLSign",
  "subjectKeyIdentifier=hash",
  "[server]",
  "basicConstraints=critical,CA:FALSE",
  "keyUsage=critical,digitalSignature,keyEncipherment",
  "extendedKeyUsage=serverAuth",
  "subjectKeyIdentifier=hash",
  "authorityKeyIdentifier=keyid,issuer",
  "subjectAltName=" +
    [
      "DNS:localhost",
      "DNS:" + host,
      "IP:127.0.0.1",
      ...ips.map((ip) => "IP:" + ip),
    ].join(","),
].join("\n");
writeFileSync(file("openssl.cnf"), config);
if (!existsSync(file("rootCA.cer")) && !existsSync(file("rootCA-key.pem"))) {
  run([
    "req",
    "-x509",
    "-newkey",
    "rsa:3072",
    "-nodes",
    "-sha256",
    "-days",
    "1825",
    "-subj",
    "/CN=Sumping Local CA " + host,
    "-keyout",
    "rootCA-key.pem",
    "-out",
    "rootCA.cer",
    "-config",
    "openssl.cnf",
    "-extensions",
    "ca",
  ]);
}
const cert = existsSync(file("server.pem"))
  ? new X509Certificate(readFileSync(file("server.pem")))
  : null;
if (
  !cert ||
  !existsSync(file("server-key.pem")) ||
  !cert.checkHost(host) ||
  ips.some((ip) => !cert.checkIP(ip)) ||
  Date.parse(cert.validTo) < Date.now() + 86400000 * 7
) {
  run([
    "req",
    "-new",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-subj",
    "/CN=" + host,
    "-keyout",
    "server-key.pem",
    "-out",
    "server.csr",
    "-config",
    "openssl.cnf",
  ]);
  run([
    "x509",
    "-req",
    "-in",
    "server.csr",
    "-CA",
    "rootCA.cer",
    "-CAkey",
    "rootCA-key.pem",
    "-CAcreateserial",
    "-out",
    "server.pem",
    "-days",
    "365",
    "-sha256",
    "-extfile",
    "openssl.cnf",
    "-extensions",
    "server",
  ]);
}
const app = next({ dev: false, hostname: host, port });
await app.prepare();
const server = createServer(
  {
    key: readFileSync(file("server-key.pem")),
    cert: readFileSync(file("server.pem")),
  },
  app.getRequestHandler(),
);
server.listen(port, "0.0.0.0", () => {
  for (const ip of ips)
    console.log("Loket LAN: https://" + ip + ":" + port + "/loket");
  console.log("Sertifikat publik untuk komputer loket: " + file("rootCA.cer"));
});
