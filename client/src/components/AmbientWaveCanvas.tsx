import { useEffect, useRef } from 'react';

export function AmbientWaveCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const surface = canvas?.parentElement;
    const context = canvas?.getContext('2d');
    if (!canvas || !surface || !context) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let frame = 0;
    let isVisible = true;
    let pointerX = 0.5;
    let pointerY = 0.4;
    let targetX = pointerX;
    let targetY = pointerY;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    const motes = Array.from({ length: 34 }, (_, index) => ({
      x: (index * 0.61803398875) % 1,
      y: (index * 0.754877666) % 1,
      radius: 0.7 + ((index * 7) % 10) / 10,
      phase: index * 1.7,
    }));

    const resizeCanvas = () => {
      const bounds = surface.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };

    const drawPatch = (
      x: number,
      y: number,
      radius: number,
      verticalScale: number,
      rotation: number,
      opacity: number,
    ) => {
      context.save();
      context.globalAlpha = opacity;
      context.translate(x, y);
      context.rotate(rotation);
      context.scale(1, verticalScale);
      const glow = context.createRadialGradient(0, 0, 0, 0, 0, radius);
      glow.addColorStop(0, 'rgba(187, 111, 255, 0.58)');
      glow.addColorStop(0.42, 'rgba(153, 73, 233, 0.34)');
      glow.addColorStop(1, 'rgba(115, 49, 194, 0)');
      context.fillStyle = glow;
      context.beginPath();
      context.arc(0, 0, radius, 0, Math.PI * 2);
      context.fill();
      context.restore();
    };

    const drawWaves = (time: number) => {
      context.save();
      context.globalCompositeOperation = 'screen';
      context.lineWidth = 1;
      context.shadowColor = 'rgba(186, 116, 255, 0.62)';
      context.shadowBlur = 13;

      for (let wave = 0; wave < 7; wave += 1) {
        const baseY = height * (0.52 + wave * 0.037);
        const amplitude = height * (0.025 + wave * 0.0025);
        const phase = time * (0.8 + wave * 0.035) + wave * 0.72;
        const stroke = context.createLinearGradient(0, baseY, width, baseY);
        stroke.addColorStop(0, 'rgba(143, 75, 214, 0)');
        stroke.addColorStop(0.22, 'rgba(176, 112, 244, 0.3)');
        stroke.addColorStop(0.5, 'rgba(210, 165, 255, 0.66)');
        stroke.addColorStop(0.78, 'rgba(160, 92, 231, 0.34)');
        stroke.addColorStop(1, 'rgba(143, 75, 214, 0)');
        context.strokeStyle = stroke;
        context.globalAlpha = 0.36 - wave * 0.025;
        context.beginPath();

        for (let x = 0; x <= width + 8; x += 8) {
          const progress = x / Math.max(width, 1);
          const ripple = Math.sin(progress * Math.PI * 2.1 + phase) * amplitude;
          const detail = Math.sin(progress * Math.PI * 4.2 - phase * 0.7) * amplitude * 0.24;
          const y = baseY + ripple + detail;
          if (x === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        }

        context.stroke();
      }

      context.restore();
    };

    const drawMotes = (time: number) => {
      context.save();
      context.globalCompositeOperation = 'screen';
      context.shadowColor = 'rgba(207, 165, 255, 0.8)';
      context.shadowBlur = 7;

      motes.forEach((mote) => {
        const drift = reducedMotion ? 0 : time * 0.025;
        const y = ((mote.y - drift) % 1 + 1) % 1;
        const opacity = 0.13 + (Math.sin(time * 2 + mote.phase) + 1) * 0.12;
        context.globalAlpha = opacity;
        context.fillStyle = '#e8d3ff';
        context.beginPath();
        context.arc(width * mote.x, height * y, mote.radius, 0, Math.PI * 2);
        context.fill();
      });

      context.restore();
    };

    const drawFrame = (timestamp: number) => {
      frame = 0;
      const time = reducedMotion ? 0 : timestamp * 0.00034;
      if (reducedMotion) {
        pointerX = targetX;
        pointerY = targetY;
      } else {
        pointerX += (targetX - pointerX) * 0.035;
        pointerY += (targetY - pointerY) * 0.035;
      }

      context.clearRect(0, 0, width, height);
      const drift = reducedMotion ? 0 : Math.sin(time * 0.7) * 0.035;
      drawPatch(
        width * (0.5 + (pointerX - 0.5) * 0.19 + drift),
        height * (0.57 + (pointerY - 0.4) * 0.12),
        width * 0.46,
        0.62,
        -0.08,
        0.86,
      );
      drawPatch(width * 0.51, height * 0.32, width * 0.29, 0.68, 0.06, 0.66);
      drawPatch(width * (0.12 + drift), height * 0.5, width * 0.3, 0.72, 0.2, 0.65);
      drawPatch(width * (0.88 - drift), height * 0.55, width * 0.31, 0.68, -0.2, 0.67);
      drawWaves(time);
      drawMotes(time);

      if (!reducedMotion && isVisible) frame = window.requestAnimationFrame(drawFrame);
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const bounds = surface.getBoundingClientRect();
      targetX = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
      targetY = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
      if (reducedMotion) drawFrame(0);
    };
    const handlePointerLeave = () => {
      targetX = 0.5;
      targetY = 0.4;
      if (reducedMotion) drawFrame(0);
    };
    const handleResize = () => {
      resizeCanvas();
      if (reducedMotion) drawFrame(0);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    const visibilityObserver = new IntersectionObserver((entries) => {
      isVisible = entries.some((entry) => entry.isIntersecting);
      if (!isVisible && frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      } else if (isVisible && reducedMotion) {
        drawFrame(0);
      } else if (isVisible && !frame) {
        frame = window.requestAnimationFrame(drawFrame);
      }
    });
    resizeObserver.observe(surface);
    visibilityObserver.observe(surface);
    window.addEventListener('resize', handleResize);
    surface.addEventListener('pointermove', handlePointerMove);
    surface.addEventListener('pointerleave', handlePointerLeave);
    resizeCanvas();
    drawFrame(0);

    return () => {
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      surface.removeEventListener('pointermove', handlePointerMove);
      surface.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, []);

  return <canvas className="landing-v3-canvas" ref={canvasRef} aria-hidden="true" />;
}
