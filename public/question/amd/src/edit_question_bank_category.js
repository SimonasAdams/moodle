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
 * Reload a question category select with the categories of the question bank chosen in a bank selector.
 *
 * @module     core_question/edit_question_bank_category
 * @copyright  2026 onwards Catalyst IT EU {@link https://catalyst-eu.net}
 * @author     Simon Adams <simon.adams@catalyst-eu.net>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import * as Fragment from 'core/fragment';
import Notification from 'core/notification';
import Pending from 'core/pending';

/**
 * Build the category options for a bank from the core_question/category_selector fragment.
 *
 * The fragment lists a disabled heading option with the bank name, followed by the bank's categories.
 *
 * @param {String} html The rendered fragment.
 * @return {HTMLOptGroupElement}
 */
const buildOptGroup = (html) => {
    const fragmentSelect = new DOMParser().parseFromString(html, 'text/html').querySelector('select');
    const optGroup = document.createElement('optgroup');
    fragmentSelect.querySelectorAll('option').forEach((option) => {
        if (option.disabled) {
            optGroup.label = option.textContent.trim();
            return;
        }
        const newOption = document.createElement('option');
        newOption.value = option.value;
        newOption.textContent = option.textContent.trim();
        optGroup.append(newOption);
    });
    return optGroup;
};

/**
 * Listen for changes to the bank selector and reload the category selector.
 *
 * @param {String} bankSelectId Id of the bank select element.
 * @param {String} categorySelectId Id of the category select element.
 * @param {Number} contextId Context id of the current question bank.
 */
export const init = (bankSelectId, categorySelectId, contextId) => {
    const bankSelect = document.getElementById(bankSelectId);
    const categorySelect = document.getElementById(categorySelectId);

    bankSelect.addEventListener('change', async() => {
        const bankCmId = parseInt(bankSelect.value);
        if (!bankCmId) {
            // Nothing chosen, or the "too many results" placeholder.
            return;
        }
        const pending = new Pending('core_question/edit_question_bank_category');
        try {
            const html = await Fragment.loadFragment('core_question', 'category_selector', contextId, {bankcmid: bankCmId});
            categorySelect.replaceChildren(buildOptGroup(html));
            categorySelect.dispatchEvent(new Event('change', {bubbles: true}));
        } catch (error) {
            Notification.exception(error);
        }
        pending.resolve();
    });
};
