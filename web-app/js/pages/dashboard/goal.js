/** Dashboard section: Yearly reading goal. */
import { icon } from '../../utils/format.js?v=20261219k';
import { goalWidgetHtml, bindGoalWidget } from '../../components/collectionWidgets.js?v=20261219k';

export function render() {
  return `
    <section class="dash-section" id="dash-goal">
      <h2><span class="ic">${icon('trophy', 20)}</span>Yearly reading goal</h2>
      <p class="sub">How many books will you finish this year? Mark books finished here, on a book's page, or in a collection.</p>
      ${goalWidgetHtml()}
    </section>`;
}
export function bind(root) { bindGoalWidget(root); }
