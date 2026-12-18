// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * Frequently used tag chips for the tags form element.
 *
 * Clicking a chip selects its tag in the enhanced tags autocomplete and hides the chip.
 * Deselecting the tag in the autocomplete shows the chip again.
 *
 * @module     core_form/tag_chips
 * @copyright  2026 Catalyst IT Europe Ltd
 * @author     Simon Adams <simon.adams@catalyst-eu.net>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {getString} from 'core/str';
import Pending from 'core/pending';
import {markFormChangedFromNode} from 'core_form/changechecker';

const SELECTORS = {
    chip: '[data-action="select-tag-chip"]',
    announcer: '[data-region="tag-chips-announcer"]',
};

/**
 * Find the option in the select that matches a tag name.
 *
 * @param {HTMLSelectElement} select The tags select element.
 * @param {String} tag The tag name.
 * @returns {HTMLOptionElement|undefined}
 */
const findOption = (select, tag) => Array.from(select.options).find((option) => option.value === tag);

/**
 * Show each chip whose tag is not selected, and hide the area when no chip is visible.
 *
 * @param {HTMLElement} area The chips area.
 * @param {HTMLSelectElement} select The tags select element.
 */
const syncChips = (area, select) => {
    let anyvisible = false;
    area.querySelectorAll(SELECTORS.chip).forEach((chip) => {
        const option = findOption(select, chip.dataset.tag);
        chip.hidden = !!option?.selected;
        anyvisible = anyvisible || !chip.hidden;
    });
    area.hidden = !anyvisible;
};

/**
 * Move focus to the nearest visible chip, or to the autocomplete input when no chip is left.
 *
 * @param {HTMLElement} area The chips area.
 * @param {HTMLElement} chip The chip that was just selected.
 */
const moveFocus = (area, chip) => {
    const chips = Array.from(area.querySelectorAll(SELECTORS.chip));
    const index = chips.indexOf(chip);
    const next = chips.slice(index + 1).find((c) => !c.hidden) ?? chips.slice(0, index).reverse().find((c) => !c.hidden);
    if (next) {
        next.focus();
        return;
    }
    area.parentElement.querySelector('input[role="combobox"], input[role="textbox"]')?.focus();
};

/**
 * Select a chip's tag in the autocomplete.
 *
 * @param {HTMLElement} area The chips area.
 * @param {HTMLSelectElement} select The tags select element.
 * @param {HTMLElement} chip The chip that was clicked.
 */
const selectChip = async(area, select, chip) => {
    const option = findOption(select, chip.dataset.tag);
    if (!option) {
        return;
    }
    const pending = new Pending('core_form/tag_chips:select');
    option.selected = true;
    // The autocomplete re-renders its selection on change, and the listener below hides the chip.
    select.dispatchEvent(new Event('change', {bubbles: true}));
    markFormChangedFromNode(select);
    moveFocus(area, chip);

    const announcer = area.querySelector(SELECTORS.announcer);
    announcer.textContent = await getString('added', 'core', chip.dataset.tag);
    setTimeout(() => {
        announcer.textContent = '';
    }, 4000);
    pending.resolve();
};

/**
 * Initialise a chips area.
 *
 * @param {String} areaid The id of the chips area.
 */
export const init = (areaid) => {
    const area = document.getElementById(areaid);
    const select = area ? document.getElementById(area.dataset.selectid) : null;
    if (!area || !select) {
        return;
    }

    // The autocomplete widget is appended to the end of the field, so move the chips below it.
    area.parentElement.append(area);

    syncChips(area, select);
    select.addEventListener('change', () => syncChips(area, select));
    area.addEventListener('click', (e) => {
        const chip = e.target.closest(SELECTORS.chip);
        if (chip) {
            e.preventDefault();
            selectChip(area, select, chip);
        }
    });
};
