<?php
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

namespace qbank_previewquestion;

use core\output\action_menu;
use core_question\local\bank\edit_menu_column;
use core_question\local\bank\question_edit_contexts;
use core_question\local\bank\view;
use moodle_url;
use stdClass;

/**
 * A question bank view of the question being previewed, used to show its actions on the preview page.
 *
 * @package   qbank_previewquestion
 * @copyright 2026 Catalyst IT Europe Ltd
 * @author    Simon Adams <simon.adams@catalyst-eu.net>
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class question_preview_view extends view {

    /**
     * @var int The id of the question being previewed.
     */
    protected int $questionid;

    /**
     * Constructor for the preview view.
     *
     * @param question_edit_contexts $contexts the contexts of the question bank that the question is in.
     * @param moodle_url $pageurl the URL of the page that the question actions return to.
     * @param stdClass $course the course that the question bank is in.
     * @param stdClass|null $cm the question bank's course module.
     * @param array $params the parameters required to initialise the view.
     * @param array $extraparams must contain 'questionid', the id of the question being previewed.
     */
    public function __construct(
        question_edit_contexts $contexts,
        moodle_url $pageurl,
        stdClass $course,
        ?stdClass $cm = null,
        array $params = [],
        array $extraparams = [],
    ) {
        $this->questionid = clean_param($extraparams['questionid'] ?? 0, PARAM_INT);
        parent::__construct($contexts, $pageurl, $course, $cm, $params, $extraparams);
    }

    /**
     * Initialise the question actions, without the preview action because the question is already being previewed.
     */
    #[\Override]
    protected function init_question_actions(): void {
        parent::init_question_actions();
        unset($this->questionactions[preview_action::class]);
    }

    /**
     * This view only shows the question actions, so it has no columns.
     *
     * @return array
     */
    #[\Override]
    protected function wanted_columns(): array {
        $this->requiredcolumns = [];
        return $this->requiredcolumns;
    }

    /**
     * This view has no columns, so it is not sorted.
     *
     * @return array
     */
    #[\Override]
    protected function default_sort(): array {
        return [];
    }

    /**
     * Build the query for the version of the question being previewed, with the fields that the question actions need.
     */
    #[\Override]
    protected function build_query(): void {
        [$fields, $joins] = $this->get_component_requirements($this->questionactions);
        $sql = ' FROM {question} q ' . implode(' ', $joins) . ' WHERE q.id = :questionid';
        $this->sqlparams = ['questionid' => $this->questionid];
        $this->countsql = 'SELECT count(1)' . $sql;
        $this->loadsql = 'SELECT ' . implode(', ', $fields) . $sql;
    }

    /**
     * Get the CSS selector for the element on the preview page that contains the question actions.
     *
     * @return string the CSS selector.
     */
    #[\Override]
    public function get_question_actions_container_selector(): string {
        return '[data-region="question-actions"]';
    }

    /**
     * Get the menu of the actions that are available for the question being previewed.
     *
     * @return action_menu|null the menu, or null if the user cannot perform any of the actions.
     */
    public function get_question_action_menu(): ?action_menu {
        global $DB;

        $this->build_query();
        $question = $DB->get_record_sql($this->loadsql, $this->sqlparams, MUST_EXIST);
        $menu = (new edit_menu_column($this))->get_action_menu($question);

        return $menu->is_empty() ? null : $menu;
    }
}
