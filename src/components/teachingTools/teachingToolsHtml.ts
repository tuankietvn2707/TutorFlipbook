import { renderTimerWidgetHtml } from './timerWidget';
import { renderScoreboardWidgetHtml } from './scoreboardWidget';
import { renderCurtainOverlayHtml } from './curtainOverlay';

export function renderTeachingToolsOverlaysHtml(): string {
  return `
    ${renderCurtainOverlayHtml()}
    ${renderTimerWidgetHtml()}
    ${renderScoreboardWidgetHtml()}
  `;
}
