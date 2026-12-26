// Returns whether the page is offline, and marks it so: the mark and the
// rendered notice must agree, since the CSS behind the mark outranks the
// notice's hidden attribute.
export const applyConnectivity = (page: Document, online: boolean): boolean => {
  const offline = !online;
  page.documentElement.toggleAttribute('data-offline', offline);

  return offline;
};
