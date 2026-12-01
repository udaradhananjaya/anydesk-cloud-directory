const directoryCollator = new Intl.Collator(undefined, {numeric: true, sensitivity: "base"});

export function sortServices(services, field, direction = "ascending") {
  const value = service => {
    const text = String(service[field] ?? "").trim();
    return field === "name" ? text : text.replace(/^https?:\/\//i, "");
  };
  const multiplier = direction === "descending" ? -1 : 1;
  return [...services].sort((a, b) => multiplier * (
    directoryCollator.compare(value(a), value(b)) ||
    directoryCollator.compare(String(a.name ?? ""), String(b.name ?? "")) ||
    directoryCollator.compare(String(a.id ?? ""), String(b.id ?? ""))
  ));
}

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
