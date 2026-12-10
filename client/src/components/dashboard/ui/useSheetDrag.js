import { useDragControls } from 'framer-motion';

// Drag-to-dismiss for framer-motion sheets and drawers, the KeptSheet way: the drag
// starts only from a handle (grabber/header), so scrolling the body never closes it.
// axis 'y' = bottom sheet (pull down), 'x' = right drawer (push right).
// Spread `motionProps` on the motion element and `handleProps` on the handle.
export default function useSheetDrag({ enabled = true, onClose, axis = 'y' }) {
  const controls = useDragControls();
  if (!enabled) return { motionProps: {}, handleProps: {} };
  return {
    motionProps: {
      drag: axis,
      dragListener: false,
      dragControls: controls,
      dragConstraints: { top: 0, bottom: 0, left: 0, right: 0 },
      dragElastic: axis === 'y' ? { top: 0, bottom: 0.6 } : { left: 0, right: 0.6 },
      onDragEnd: (_, info) => {
        if (info.offset[axis] > 90 || info.velocity[axis] > 500) onClose?.();
      },
    },
    // Touch and pen only: a mouse press on a header should select text, not move the panel.
    handleProps: { onPointerDown: (e) => { if (e.pointerType !== 'mouse') controls.start(e); }, style: { touchAction: 'none' } },
  };
}
