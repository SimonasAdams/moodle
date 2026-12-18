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

namespace core_question\output;

use cm_info;
use core\context;
use core\output\renderable;
use core\output\renderer_base;
use core\output\templatable;
use core_question\local\bank\formatted_bank;

/**
 * A picker for choosing a question bank and one of its categories.
 *
 * The bank is chosen from the pinned banks, the selected bank, or a search of the shared banks that the user can add
 * questions to. Use it with the core_question/bank_category_picker AMD module.
 *
 * @package   core_question
 * @copyright 2026 Catalyst IT Europe Ltd
 * @author    Simon Adams <simon.adams@catalyst-eu.net>
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class bank_category_picker implements renderable, templatable {
    /**
     * Constructor.
     *
     * @param context $filtercontext The context used to format bank names and to search for banks.
     * @param cm_info $selectedbank The bank selected when the picker is shown.
     * @param int $selectedcategoryid The category selected when the picker is shown. It must belong to $selectedbank.
     * @param array $pinnedbanks Banks that are always offered, even when the user searches, as a list of
     *     ['value' => course module id, 'label' => bank label].
     */
    public function __construct(
        /** @var context The context used to format bank names and to search for banks. */
        protected context $filtercontext,
        /** @var cm_info The bank selected when the picker is shown. */
        protected cm_info $selectedbank,
        /** @var int The category selected when the picker is shown. */
        protected int $selectedcategoryid,
        /** @var array Banks that are always offered, as a list of ['value' => cmid, 'label' => label]. */
        protected array $pinnedbanks = [],
    ) {
    }

    /**
     * Export the data for the core_question/bank_category_picker template.
     *
     * @param renderer_base $output
     * @return array
     */
    public function export_for_template(renderer_base $output): array {
        $banks = [];
        foreach ($this->pinnedbanks as $pinnedbank) {
            $banks[] = [
                'value' => $pinnedbank['value'],
                'label' => $pinnedbank['label'],
                'selected' => $pinnedbank['value'] == $this->selectedbank->id,
            ];
        }
        if (!in_array($this->selectedbank->id, array_column($this->pinnedbanks, 'value'))) {
            $formattedbank = new formatted_bank(
                cminfo: $this->selectedbank,
                filtercontext: $this->filtercontext,
                questioncategories: [],
                shared: true,
                recent: false,
            );
            $banks[] = [
                'value' => $this->selectedbank->id,
                'label' => $formattedbank->get_formatted()->coursenamebankname,
                'selected' => true,
            ];
        }

        $categoryselector = new question_category_selector(
            [$this->selectedbank->context],
            selected: "{$this->selectedcategoryid},{$this->selectedbank->context->id}",
            autocomplete: true,
        );

        return [
            'contextid' => $this->filtercontext->id,
            'banks' => $banks,
            'pinnedbanks' => json_encode(array_values($this->pinnedbanks)),
            'categories' => $categoryselector->export_for_template($output),
        ];
    }
}
