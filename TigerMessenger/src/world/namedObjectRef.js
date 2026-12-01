// Per-frame name lookups walk the whole subtree; keep the found object while it is still
// named the same and attached under root. A miss searches again on the next call.
export function namedObjectRef(root, name) {
  let ref = null;
  const attached = (o) => { for (; o; o = o.parent) if (o === root) return true; return false; };
  return () => {
    if (ref && ref.name === name && attached(ref)) return ref;
    ref = root.getObjectByName(name) || null;
    return ref;
  };
}
