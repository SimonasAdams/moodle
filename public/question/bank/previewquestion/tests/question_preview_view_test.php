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
use core_question\local\bank\question_edit_contexts;
use core_question\local\bank\view;
use moodle_url;

/**
 * Tests for the question bank view that shows the question actions on the preview page.
 *
 * @package   qbank_previewquestion
 * @copyright 2026 Catalyst IT Europe Ltd
 * @author    Simon Adams <simon.adams@catalyst-eu.net>
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
#[\PHPUnit\Framework\Attributes\CoversClass(question_preview_view::class)]
final class question_preview_view_test extends \advanced_testcase {
    #[\Override]
    public function setUp(): void {
        parent::setUp();
        $this->resetAfterTest();
    }

    /**
     * Load and return data to run assertions with.
     * @return array
     */
    protected function get_test_data(): array {
        $generator = self::getDataGenerator();
        $course = $generator->create_course();
        $qbank = $generator->create_module('qbank', ['course' => $course->id]);
        $cm = get_coursemodule_from_id('qbank', $qbank->cmid);
        $context = \context_module::instance($qbank->cmid);
        $category = question_get_default_category($context->id, true);
        $question = $generator->get_plugin_generator('core_question')->create_question(
            'numerical',
            null,
            ['name' => 'Example question', 'category' => $category->id]
        );
        $returnurl = new moodle_url('/question/edit.php', ['cmid' => $cm->id]);

        return ['course' => $course, 'cm' => $cm, 'context' => $context, 'question' => $question, 'returnurl' => $returnurl];
    }

    /**
     * Get the action menu that the preview view gives for a question.
     *
     * @param int $questionid the id of the question being previewed.
     * @return action_menu|null
     */
    protected function get_question_action_menu(int $questionid): ?action_menu {
        [
            'course' => $course,
            'cm' => $cm,
            'context' => $context,
            'returnurl' => $returnurl,
        ] = $this->get_test_data();

        $view = new question_preview_view(
            new question_edit_contexts($context),
            $returnurl,
            $course,
            $cm,
            [],
            ['questionid' => $questionid],
        );
        return $view->get_question_action_menu();
    }

    /**
     * Get the labels of all the items in an action menu.
     *
     * @param action_menu $menu
     * @return string[]
     */
    protected function get_menu_labels(action_menu $menu): array {
        return array_map(fn($action) => $action->text, $menu->get_secondary_actions());
    }

    /**
     * Get the URL of the item in an action menu that has a particular label.
     *
     * @param action_menu $menu
     * @param string $label
     * @return moodle_url
     */
    protected function get_menu_item_url(action_menu $menu, string $label): moodle_url {
        foreach ($menu->get_secondary_actions() as $action) {
            if ($action->text === $label) {
                return $action->url;
            }
        }
        $this->fail("The action menu does not have the item '{$label}'.");
    }

    /**
     * The menu has the question bank's actions for the question, apart from preview, whatever actions the bank has.
     */
    public function test_get_question_action_menu(): void {
        self::setAdminUser();
        [
            'course' => $course,
            'cm' => $cm,
            'context' => $context,
            'question' => $question,
            'returnurl' => $returnurl,
        ] = $this->get_test_data();
        $contexts = new question_edit_contexts($context);

        $bankview = new view($contexts, $returnurl, $course, $cm);
        $previewview = new question_preview_view(
            $contexts,
            $returnurl,
            $course,
            $cm,
            [],
            ['questionid' => $question->id]
        );

        // The preview view should have the same actions as the question bank, apart from preview.
        $this->assertEqualsCanonicalizing(
            array_diff(array_keys($bankview->get_question_actions()), [preview_action::class]),
            array_keys($previewview->get_question_actions()),
        );

        // Assert the preview action label isn't present in the menu.
        $menu = $previewview->get_question_action_menu();
        $this->assertNotNull($menu);
        $this->assertNotContains(get_string('preview'), $this->get_menu_labels($menu));

        // The actions are for the question's bank, and return to the URL the view was given.
        $editurl = $this->get_menu_item_url($menu, get_string('editquestion', 'question'));
        $this->assertEquals($question->id, $editurl->param('id'));
        $this->assertEquals($cm->id, $editurl->param('cmid'));
        $this->assertEquals($returnurl->out_as_local_url(false), $editurl->param('returnurl'));
    }

    /**
     * The actions are for the version of the question being previewed, not always the latest version.
     */
    public function test_get_question_action_menu_uses_previewed_version(): void {
        self::setAdminUser();
        ['question' => $question] = $this->get_test_data();
        $questiongenerator = self::getDataGenerator()->get_plugin_generator('core_question');
        $latestversion = $questiongenerator->update_question($question, null, ['name' => 'Example question v2']);

        $menu = $this->get_question_action_menu($question->id);
        $editurl = $this->get_menu_item_url($menu, get_string('editquestion', 'question'));
        $this->assertEquals($question->id, $editurl->param('id'));

        $menu = $this->get_question_action_menu($latestversion->id);
        $editurl = $this->get_menu_item_url($menu, get_string('editquestion', 'question'));
        $this->assertEquals($latestversion->id, $editurl->param('id'));
    }

    /**
     * There is no menu for a user who cannot perform any of the actions.
     */
    public function test_get_question_action_menu_without_capabilities(): void {
        self::setUser(self::getDataGenerator()->create_user());

        ['question' => $question] = $this->get_test_data();

        $this->assertNull($this->get_question_action_menu($question->id));
    }
}
