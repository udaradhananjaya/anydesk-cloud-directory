// Keep the displayed/copied address as entered, but use a validated URL to open it.
export function serviceUrl(value) {
  const address = value.trim();
  if (!address || /[\s\\]/.test(address)) throw new Error("Enter a valid service address without spaces.");
  const hasScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(address);
  const url = new URL(hasScheme ? address : `http://${address}`);
  if (!["http:", "https:"].includes(url.protocol) || !url.hostname || url.username || url.password) {
    throw new Error("Use an HTTP or HTTPS address without a username or password.");
  }
  if (!hasScheme && ["9090", "9443"].includes(url.port)) url.protocol = "https:";
  return url.href;
}
