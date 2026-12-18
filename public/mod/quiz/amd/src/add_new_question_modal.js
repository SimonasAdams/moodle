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
 * The modal for adding a new question to a quiz.
 *
 * Step 1 chooses the bank and category to save the question in. Step 2 chooses the question type, then goes to the
 * question editing form. This replaces the moodle-mod_quiz-questionchooser YUI module.
 *
 * @module     mod_quiz/add_new_question_modal
 * @copyright  2026 Catalyst IT Europe Ltd
 * @author     Simon Adams <simon.adams@catalyst-eu.net>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Modal from 'core/modal';
import * as Fragment from 'core/fragment';
import Notification from 'core/notification';
import Pending from 'core/pending';
import Templates from 'core/templates';
import {getString} from 'core/str';
import BankCategoryPicker from 'core_question/bank_category_picker';

const SELECTORS = {
    TRIGGER: '.menu [data-action="addquestion"]',
    STEP_BANK: '[data-region="step-bank"]',
    STEP_QTYPE: '[data-region="step-qtype"]',
    PICKER: '[data-region="bank-category-picker"]',
    TARGET_SUMMARY: '[data-region="target-summary"]',
    FORM: '#chooserform',
    FORM_HIDDEN_INPUTS: '#typeformdiv',
    OPTION: '#chooserform .option',
    OPTION_RADIO: '#chooserform .option input[type="radio"]',
    BACK_BUTTON: '[data-action="back"]',
    NEXT_BUTTON: '[data-action="next"]',
    ADD_BUTTON: '[data-action="add"]',
    FOOTER_BUTTONS: '.modal-footer button',
};

/**
 * The parameters copied from the Add menu link into the question type form, as the YUI chooser did.
 * The category comes from the picker instead.
 */
const LINK_PARAMS = ['returnurl', 'cmid', 'addonpage', 'appendqnumstring'];

export default class ModalAddNewQuestion extends Modal {
    static TYPE = 'mod_quiz/add_new_question';

    /**
     * Open the modal when "a new question" is chosen from an Add menu on the quiz edit page.
     *
     * @param {number} contextId The quiz context id.
     */
    static init(contextId) {
        document.addEventListener('click', (e) => {
            const trigger = e.target.closest(SELECTORS.TRIGGER);
            if (!trigger) {
                return;
            }
            e.preventDefault();
            ModalAddNewQuestion.create({
                contextId,
                linkParams: new URL(trigger.href).searchParams,
                title: getString('newquestionlocation', 'mod_quiz'),
                show: true,
            }).catch(Notification.exception);
        });
    }

    /**
     * Load the body and footer, then set up the bank and category picker.
     *
     * @param {Object} modalConfig
     */
    configure(modalConfig) {
        this.linkParams = modalConfig.linkParams;
        this.picker = null;
        modalConfig.removeOnClose = true;
        modalConfig.large = false;
        modalConfig.body = Fragment.loadFragment('mod_quiz', 'add_new_question', modalConfig.contextId, {});
        modalConfig.footer = Templates.render('mod_quiz/add_new_question_footer', {});
        super.configure(modalConfig);

        Promise.all([this.getBodyPromise(), this.getFooterPromise()])
            .then(() => this.initialisePicker())
            .catch(Notification.exception);
    }

    /**
     * Set up the bank and category picker in step 1.
     *
     * @return {Promise<void>}
     */
    async initialisePicker() {
        const pending = new Pending('mod_quiz/add_new_question_modal:initialisePicker');
        const root = this.getRoot()[0];
        this.picker = await BankCategoryPicker.init(root.querySelector(SELECTORS.PICKER));
        root.addEventListener(BankCategoryPicker.eventTypes.selectionChanged, () => this.updateNextButton());
        this.updateNextButton();
        pending.resolve();
    }

    /**
     * Register the listeners for the footer buttons and the question type form.
     */
    registerEventListeners() {
        super.registerEventListeners();
        const root = this.getRoot()[0];

        root.addEventListener('click', (e) => {
            if (e.target.closest(SELECTORS.NEXT_BUTTON)) {
                e.preventDefault();
                this.showQuestionTypeStep().catch(Notification.exception);
            } else if (e.target.closest(SELECTORS.BACK_BUTTON)) {
                e.preventDefault();
                this.showBankStep();
            }
        });

        root.addEventListener('change', (e) => {
            if (e.target.matches(SELECTORS.OPTION_RADIO)) {
                this.selectQuestionType(e.target);
            }
        });

        // Double-clicking a question type adds it straight away, as in the YUI chooser.
        root.addEventListener('dblclick', (e) => {
            const radio = e.target.closest(SELECTORS.OPTION)?.querySelector('input[type="radio"]');
            if (radio) {
                radio.checked = true;
                this.selectQuestionType(radio);
                root.querySelector(SELECTORS.FORM).requestSubmit(root.querySelector(SELECTORS.ADD_BUTTON));
            }
        });

        root.addEventListener('submit', (e) => {
            if (e.target.matches(SELECTORS.FORM)) {
                this.prepareSubmission(e.target);
            }
        });
    }

    /**
     * Move to step 2, the question type chooser.
     *
     * @return {Promise<void>}
     */
    async showQuestionTypeStep() {
        const selection = this.picker?.getSelection();
        if (!selection) {
            return;
        }
        const root = this.getRoot()[0];
        root.querySelector(SELECTORS.TARGET_SUMMARY).textContent = await getString('newquestiontarget', 'mod_quiz', {
            bank: selection.bankLabel,
            category: selection.categoryLabel,
        });
        this.setTitle(getString('chooseqtypetoadd', 'question'));
        this.showStep(true);
        const radio = root.querySelector(`${SELECTORS.OPTION_RADIO}:checked`) ?? root.querySelector(SELECTORS.OPTION_RADIO);
        radio?.focus();
    }

    /**
     * Go back to step 1, keeping the bank and category selected there.
     */
    showBankStep() {
        this.setTitle(getString('newquestionlocation', 'mod_quiz'));
        this.showStep(false);
        this.getRoot()[0].querySelector(`${SELECTORS.STEP_BANK} input[type="text"]`)?.focus();
    }

    /**
     * Show one step and its footer buttons.
     *
     * @param {boolean} questionTypes True to show step 2, the question types. False to show step 1.
     */
    showStep(questionTypes) {
        const root = this.getRoot()[0];
        root.querySelector(SELECTORS.STEP_BANK).classList.toggle('d-none', questionTypes);
        root.querySelector(SELECTORS.STEP_QTYPE).classList.toggle('d-none', !questionTypes);
        root.querySelector(SELECTORS.BACK_BUTTON).classList.toggle('d-none', !questionTypes);
        root.querySelector(SELECTORS.NEXT_BUTTON).classList.toggle('d-none', questionTypes);
        root.querySelector(SELECTORS.ADD_BUTTON).classList.toggle('d-none', !questionTypes);
    }

    /**
     * Mark the chosen question type, which shows its description, and allow it to be added.
     *
     * @param {HTMLInputElement} radio The radio button of the chosen question type.
     */
    selectQuestionType(radio) {
        const root = this.getRoot()[0];
        root.querySelectorAll(SELECTORS.OPTION).forEach((option) => {
            option.classList.toggle('selected', option.contains(radio));
        });
        root.querySelector(SELECTORS.ADD_BUTTON).disabled = false;
    }

    /**
     * Enable Next only while a category is selected.
     */
    updateNextButton() {
        this.getRoot()[0].querySelector(SELECTORS.NEXT_BUTTON).disabled = !this.picker?.getSelection();
    }

    /**
     * Fill in the hidden fields of the question type form before it is submitted.
     *
     * @param {HTMLFormElement} form The question type form.
     */
    prepareSubmission(form) {
        const params = {
            ...Object.fromEntries(LINK_PARAMS.map((name) => [name, this.linkParams.get(name) ?? ''])),
            category: this.picker.getSelection().categoryId,
        };
        Object.entries(params).forEach(([name, value]) => {
            let input = form.querySelector(`input[type="hidden"][name="${name}"]`);
            if (!input) {
                input = document.createElement('input');
                input.type = 'hidden';
                input.name = name;
                form.querySelector(SELECTORS.FORM_HIDDEN_INPUTS).append(input);
            }
            input.value = value;
        });
        // Stop the form being submitted twice.
        this.getRoot()[0].querySelectorAll(SELECTORS.FOOTER_BUTTONS).forEach((button) => {
            button.disabled = true;
        });
    }
}
