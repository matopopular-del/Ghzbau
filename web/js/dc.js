/* Malý runtime pro šablony webu GHZ Bau: {{hodnoty}}, <sc-if>, <sc-for>, onClick/onSubmit. */
(function () {
  function DCLogic() { this.state = {}; this.props = {}; }
  DCLogic.prototype.setState = function (patch) {
    Object.assign(this.state, typeof patch === 'function' ? patch(this.state) : patch);
    if (this.__render) this.__render();
  };
  window.DCLogic = DCLogic;

  function lookup(path, scope) {
    path = path.trim();
    if (path === 'true') return true;
    if (path === 'false') return false;
    var parts = path.split('.'), o = scope;
    for (var i = 0; i < parts.length; i++) { if (o == null) return undefined; o = o[parts[i]]; }
    return o;
  }
  var HOLE = /\{\{(.*?)\}\}/g;
  var WHOLE = /^\s*\{\{(.*?)\}\}\s*$/;

  function walk(node, scope) {
    var kids = Array.prototype.slice.call(node.childNodes);
    for (var k = 0; k < kids.length; k++) {
      var ch = kids[k];
      if (ch.nodeType === 3) {
        if (ch.textContent.indexOf('{{') !== -1) ch.textContent = ch.textContent.replace(HOLE, function (_, p) { var v = lookup(p, scope); return v == null ? '' : String(v); });
        continue;
      }
      if (ch.nodeType !== 1) continue;
      var tag = ch.tagName.toLowerCase();
      if (tag === 'sc-if') {
        var cond = lookup(ch.getAttribute('value').replace(/[{}]/g, ''), scope);
        if (cond) { walk(ch, scope); while (ch.firstChild) ch.parentNode.insertBefore(ch.firstChild, ch); }
        ch.parentNode.removeChild(ch);
        continue;
      }
      if (tag === 'sc-for') {
        var list = lookup(ch.getAttribute('list').replace(/[{}]/g, ''), scope) || [];
        var as = ch.getAttribute('as');
        for (var i = 0; i < list.length; i++) {
          var cl = ch.cloneNode(true);
          var s2 = Object.create(scope); s2[as] = list[i]; s2.$index = i;
          walk(cl, s2);
          while (cl.firstChild) ch.parentNode.insertBefore(cl.firstChild, ch);
        }
        ch.parentNode.removeChild(ch);
        continue;
      }
      var attrs = Array.prototype.slice.call(ch.attributes);
      for (var a = 0; a < attrs.length; a++) {
        var at = attrs[a];
        if (at.value.indexOf('{{') === -1) continue;
        var m = WHOLE.exec(at.value);
        if (at.name.indexOf('on') === 0 && m) {
          var fn = lookup(m[1], scope);
          ch.removeAttribute(at.name);
          if (typeof fn === 'function') ch.addEventListener(at.name.slice(2), fn);
          continue;
        }
        var val = at.value.replace(HOLE, function (_, p) { var v = lookup(p, scope); return v == null ? '' : String(v); });
        ch.setAttribute(at.name, val);
      }
      walk(ch, scope);
    }
  }

  window.mountDC = function (Component, root, tpl) {
    var c = new Component();
    var render = function () {
      var frag = tpl.content.cloneNode(true);
      walk(frag, c.renderVals());
      root.replaceChildren(frag);
    };
    c.__render = render;
    render();
    return c;
  };
})();
