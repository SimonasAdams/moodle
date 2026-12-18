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
 * A picker for choosing a question bank and one of its categories.
 *
 * Works on the markup from the core_question/bank_category_picker template. The picker can be embedded in a modal
 * or a page. It fires the selectionChanged event in {@link BankCategoryPicker.eventTypes} on its root element
 * whenever the selection changes.
 *
 * @module     core_question/bank_category_picker
 * @copyright  2026 Catalyst IT Europe Ltd
 * @author     Simon Adams <simon.adams@catalyst-eu.net>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import AutoComplete from 'core/form-autocomplete';
import * as Fragment from 'core/fragment';
import Notification from 'core/notification';
import Pending from 'core/pending';
import Templates from 'core/templates';
import {getString} from 'core/str';

const SELECTORS = {
    BANK_SELECT: '[data-region="bank-select"]',
    CATEGORY_SELECTOR: '.question_category_selector',
    CATEGORY_SELECT: 'select.selectcategory',
};

export default class BankCategoryPicker {
    /**
     * Events fired by the picker. A static property rather than a named export, because the AMD build only
     * supports modules with a default export or named exports, not both.
     *
     * @type {{selectionChanged: string}}
     */
    static eventTypes = {
        selectionChanged: 'core_question/bank_category_picker:selectionChanged',
    };

    /**
     * Set up the picker on the given element. Use {@link BankCategoryPicker.init} instead of calling this directly.
     *
     * @param {HTMLElement} root The element containing the picker markup.
     */
    constructor(root) {
        this.root = root;
        this.bankSelect = root.querySelector(SELECTORS.BANK_SELECT);
        // The category last selected in each bank shown, so switching back to a bank selects it again.
        this.categoryByBank = new Map();
        this.placeholder = '';
    }

    /**
     * Turn the picker's selects into autocompletes, and start listening for changes.
     *
     * @param {HTMLElement} root The element containing the picker markup.
     * @return {Promise<BankCategoryPicker>}
     */
    static async init(root) {
        const picker = new BankCategoryPicker(root);
        await picker.enhance();
        return picker;
    }

    /**
     * Enhance both selects and register the event listeners.
     *
     * @return {Promise<void>}
     */
    async enhance() {
        const pending = new Pending('core_question/bank_category_picker:enhance');
        this.placeholder = await getString('switchersearchbyname', 'core_question');
        await AutoComplete.enhance(
            `#${this.bankSelect.id}`,
            false,
            'core_question/question_banks_datasource',
            this.placeholder,
            false,
            true,
            '',
            true,
        );
        await this.enhanceCategorySelect();
        this.rememberCategory();
        this.bankSelect.addEventListener('change', () => this.changeBank());
        pending.resolve();
    }

    /**
     * Enhance the category select, which is replaced every time the bank changes.
     *
     * @return {Promise<void>}
     */
    async enhanceCategorySelect() {
        const categorySelect = this.getCategorySelect();
        await AutoComplete.enhance(
            `#${categorySelect.id}`,
            false,
            null,
            this.placeholder,
            false,
            true,
            '',
            true,
        );
        categorySelect.addEventListener('change', () => {
            this.rememberCategory();
            this.notifySelectionChanged();
        });
    }

    /**
     * Get the current category select element.
     *
     * @return {HTMLSelectElement}
     */
    getCategorySelect() {
        return this.root.querySelector(SELECTORS.CATEGORY_SELECT);
    }

    /**
     * Remember the category selected in the current bank.
     */
    rememberCategory() {
        const selection = this.getSelection();
        if (selection) {
            this.categoryByBank.set(selection.bankCmId, this.getCategorySelect().value);
        }
    }

    /**
     * Load the categories of the newly selected bank, selecting the category last used in it if there is one.
     *
     * @return {Promise<void>}
     */
    async changeBank() {
        const bankCmId = parseInt(this.bankSelect.value);
        if (!bankCmId) {
            // Nothing is selected, or the "too many results" placeholder was chosen.
            return;
        }
        const pending = new Pending('core_question/bank_category_picker:changeBank');
        try {
            await Fragment.loadFragment(
                'core_question',
                'category_selector',
                this.bankSelect.dataset.contextid,
                {bankcmid: bankCmId},
            ).then((html, js) => Templates.replaceNode(this.root.querySelector(SELECTORS.CATEGORY_SELECTOR), html, js));
            const categorySelect = this.getCategorySelect();
            const remembered = this.categoryByBank.get(bankCmId);
            if (remembered && categorySelect.querySelector(`option[value="${remembered}"]`)) {
                categorySelect.value = remembered;
            }
            await this.enhanceCategorySelect();
            this.rememberCategory();
            this.notifySelectionChanged();
        } catch (error) {
            Notification.exception(error);
        }
        pending.resolve();
    }

    /**
     * Fire the selectionChanged event on the root element.
     */
    notifySelectionChanged() {
        this.root.dispatchEvent(new CustomEvent(BankCategoryPicker.eventTypes.selectionChanged, {
            bubbles: true,
            detail: {selection: this.getSelection()},
        }));
    }

    /**
     * Get the selected bank and category.
     *
     * @return {{bankCmId: number, categoryId: number, contextId: number, bankLabel: string, categoryLabel: string}|null}
     *     The selection, or null if no category is selected.
     */
    getSelection() {
        const bankCmId = parseInt(this.bankSelect.value);
        const categorySelect = this.getCategorySelect();
        const [categoryId, contextId] = (categorySelect?.value ?? '').split(',').map((value) => parseInt(value));
        if (!bankCmId || !categoryId) {
            return null;
        }
        return {
            bankCmId,
            categoryId,
            contextId,
            bankLabel: this.bankSelect.selectedOptions[0]?.textContent.trim() ?? '',
            categoryLabel: categorySelect.selectedOptions[0]?.textContent.trim() ?? '',
        };
    }
}
