function fitToWorkArea(bounds, area) {
  const width = Math.min(bounds.width, area.width);
  const height = Math.min(bounds.height, area.height);
  return {
    x: Math.max(area.x, Math.min(bounds.x, area.x + area.width - width)),
    y: Math.max(area.y, Math.min(bounds.y, area.y + area.height - height)),
    width, height
  };
}
const sameBounds = (a, b) => ['x', 'y', 'width', 'height'].every(key => a[key] === b[key]);

function keepWindowOnScreen(window, screen) {
  let suspended = 0, adjusting = false, pending;
  const skip = () => suspended || adjusting || window.isDestroyed() || window.isMinimized() || window.isMaximized() || window.isFullScreen();
  function apply(bounds, display = screen.getDisplayMatching(bounds)) {
    const area = display.workArea, fitted = fitToWorkArea(bounds, area);
    adjusting = true;
    try {
      const minimum = window.isResizable() ? [Math.min(900, area.width), Math.min(680, area.height)] : window.getMinimumSize().map((size, i) => Math.min(size, i ? fitted.height : fitted.width));
      if (minimum.some((size, i) => size !== window.getMinimumSize()[i])) window.setMinimumSize(...minimum);
      if (!window.isResizable() && (bounds.width !== fitted.width || bounds.height !== fitted.height)) window.setMaximumSize(fitted.width, fitted.height);
      if (!sameBounds(window.getBounds(), fitted)) window.setBounds(fitted);
    } finally { adjusting = false; }
    return fitted;
  }
  function ensureVisible() { if (!skip()) apply(window.getBounds()); }
  function willMove(event, bounds) {
    if (skip()) return;
    // Following the pointer allows a clamped window to cross onto another monitor.
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    if (!sameBounds(bounds, fitToWorkArea(bounds, display.workArea))) {
      event.preventDefault(); apply(bounds, display);
    }
  }
  function willResize(event, bounds) {
    if (skip()) return;
    const display = screen.getDisplayMatching(bounds);
    if (!sameBounds(bounds, fitToWorkArea(bounds, display.workArea))) {
      event.preventDefault(); apply(bounds, display);
    }
  }
  function displayChanged() {
    clearImmediate(pending);
    pending = setImmediate(ensureVisible);
  }
  window.on('will-move', willMove);
  window.on('will-resize', willResize);
  window.on('move', ensureVisible);
  window.on('resize', ensureVisible);
  window.on('restore', displayChanged);
  window.on('unmaximize', displayChanged);
  for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(event, displayChanged);
  window.once('closed', () => {
    clearImmediate(pending);
    for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) screen.removeListener(event, displayChanged);
  });
  ensureVisible();
  return {
    ensureVisible,
    update(callback) {
      suspended++;
      try { return callback(); }
      finally { suspended--; ensureVisible(); }
    }
  };
}
module.exports = { fitToWorkArea, keepWindowOnScreen };
