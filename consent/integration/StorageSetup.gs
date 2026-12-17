// Run from the editor with intake closed. The trailing underscore keeps this private.
function prepareConsentStorage_() {
  return locked_(() => {
    const properties = props_();
    if (properties.getProperty('MODE') !== null) {
      throw Error('Close intake before checking the storage destination.');
    }
    const parent = uniqueConsentFolder_('LoveJoy Market');
    const root = uniqueConsentFolder_('Tattoo Consent Forms', parent.id);
    const home = Drive.Files.get('root', {fields: 'id'}).id;
    const visited = new Set([root.id]);
    let folder = parent;
    while (folder.id !== home) {
      if (visited.has(folder.id) || !folder.parents || folder.parents.length !== 1) {
        throw Error('The private folder ancestry could not be verified.');
      }
      visited.add(folder.id);
      if (folder.parents[0] === home) break;
      folder = owner_(folder.parents[0], FOLDER_);
    }
    const destination = {PRIVATE_PARENT: parent.id, PRIVATE_ROOT: root.id};
    for (const [key, id] of Object.entries(destination)) {
      if ([properties.getProperty('CANDIDATE'), properties.getProperty('SELECTED_SANDBOX')].includes(id)) {
        throw Error('The destination overlaps practice storage.');
      }
      const saved = properties.getProperty(key);
      if (saved !== null && saved !== id) throw Error('A different destination is already configured.');
    }
    properties.setProperties(destination, false);
    for (const [key, id] of Object.entries(destination)) {
      if (properties.getProperty(key) !== id) throw Error('Storage configuration could not be verified.');
    }
    console.info('Private destination verified and saved. Intake remains closed.');
  });
}

function uniqueConsentFolder_(name, parentId) {
  const clauses = ["trashed = false", "mimeType = '" + FOLDER_ + "'", "name = '" + name + "'", "'me' in owners"];
  if (parentId) clauses.push("'" + parentId + "' in parents");
  let token;
  const ids = [];
  do {
    const options = {q: clauses.join(' and '), spaces: 'drive', fields: 'nextPageToken,incompleteSearch,files(id)', pageSize: 100};
    if (token) options.pageToken = token;
    const result = Drive.Files.list(options);
    if (result.incompleteSearch) throw Error('Drive could not finish checking the destination.');
    (result.files || []).forEach(file => ids.push(file.id));
    token = result.nextPageToken;
  } while (token && ids.length <= 1);
  if (!ids.length) throw Error('The script cannot see the ' + name + ' folder with its current file access.');
  if (ids.length !== 1) throw Error('More than one matching ' + name + ' folder is visible.');
  return owner_(ids[0], FOLDER_, parentId);
}
