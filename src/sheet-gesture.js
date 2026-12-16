/**
 * 移动端半屏抽屉 (.bottom-drawer) 与 <dialog> Bottom Sheet 原生触摸手势控制
 * - 在 .drawer-handle 上滑 (> 36px)：展开至 90dvh 高视野模式 (.is-expanded)
 * - 在 .drawer-handle 下滑 (> 52px)：若处于高视野则退回半屏，否则顺滑关闭抽屉
 * - 在移动端 <dialog> 的 .dialog-head 下滑 (> 68px)：顺滑关闭弹窗
 */
export function attachSheetGestures({ dialog, onCloseDrawer }) {
  let activeSheet = null;
  let kind = '';
  let startY = 0;
  let currentDy = 0;
  let moved = false;

  document.addEventListener('touchstart', event => {
    if (event.touches.length !== 1) return;
    const drawerHandle = event.target.closest('.bottom-drawer .drawer-handle, .bottom-drawer .drawer-head');
    if (drawerHandle && !event.target.closest('button')) {
      const sheet = drawerHandle.closest('.bottom-drawer');
      if (sheet) {
        activeSheet = sheet;
        kind = 'drawer';
        startY = event.touches[0].clientY;
        currentDy = 0;
        moved = false;
        sheet.style.transition = 'none';
        return;
      }
    }

    if (window.innerWidth <= 768 && dialog?.open) {
      const dialogHead = event.target.closest('#dialog .dialog-head');
      if (dialogHead && !event.target.closest('button') && dialog.scrollTop <= 2) {
        activeSheet = dialog;
        kind = 'dialog';
        startY = event.touches[0].clientY;
        currentDy = 0;
        moved = false;
        dialog.style.transition = 'none';
      }
    }
  }, { passive: true });

  document.addEventListener('touchmove', event => {
    if (!activeSheet || event.touches.length !== 1) return;
    const dy = event.touches[0].clientY - startY;
    if (Math.abs(dy) > 6) moved = true;
    currentDy = dy;
    if (dy > 0) {
      activeSheet.style.transform = `translateY(${Math.min(dy, 320)}px)`;
    } else if (kind === 'drawer' && dy < 0) {
      activeSheet.style.transform = `translateY(${Math.max(dy * 0.25, -24)}px)`;
    }
  }, { passive: true });

  function finishGesture() {
    if (!activeSheet) return;
    const sheet = activeSheet;
    const sheetKind = kind;
    const dy = currentDy;
    const didMove = moved;
    activeSheet = null;
    kind = '';
    currentDy = 0;
    moved = false;

    sheet.style.transition = 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)';
    sheet.style.transform = '';
    setTimeout(() => {
      if (sheet.isConnected) sheet.style.transition = '';
    }, 220);

    if (!didMove) return;

    if (sheetKind === 'drawer') {
      if (dy < -36) {
        sheet.classList.add('is-expanded');
      } else if (dy > 52) {
        if (sheet.classList.contains('is-expanded')) {
          sheet.classList.remove('is-expanded');
        } else {
          onCloseDrawer?.();
        }
      }
    } else if (sheetKind === 'dialog' && dy > 68) {
      if (dialog?.open) dialog.close();
    }
  }

  document.addEventListener('touchend', finishGesture, { passive: true });
  document.addEventListener('touchcancel', finishGesture, { passive: true });
}
