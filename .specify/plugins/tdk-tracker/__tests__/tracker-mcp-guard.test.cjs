'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { trackerConfig, runIn, mcp } = require('./tracker-test-helpers.cjs');

const cfg = (provider, access = 'readonly') => ({ tracker: trackerConfig(provider, access) });
const status = (provider, tool, input, access) => runIn(cfg(provider, access), mcp(tool, input)).status;

describe('MCP classification', () => {
  it('github server writes block, reads and unrelated tools pass', () => {
    assert.equal(status('github', 'mcp__github__create_issue'), 2);
    assert.equal(status('github', 'mcp__github__add_issue_comment'), 2);
    assert.equal(status('github', 'mcp__github__add_issue_comment', {}, 'comment'), 0);
    assert.equal(status('github', 'mcp__github__update_issue', {}, 'comment'), 2);
    assert.equal(status('github', 'mcp__github__update_issue', {}, 'write'), 0);
    assert.equal(status('github', 'mcp__github__create_pull_request'), 0);
    assert.equal(status('github', 'mcp__github__list_sub_issues'), 0);
    assert.equal(status('github', 'mcp__github__get_issue'), 0);
    assert.equal(status('github', 'mcp__github__search_issues'), 0);
  });

  it('server matches by token, case-insensitively', () => {
    assert.equal(status('github', 'mcp__claude_ai_GitHub__issue_write'), 2);
    assert.equal(status('github', 'mcp__claude_ai_Claude_Docs__update'), 0);
    assert.equal(status('github', 'mcp__gitlab__create_issue'), 0);
    assert.equal(status('gitlab', 'mcp__github__create_issue'), 0);
  });

  it('gitlab names derived from research', () => {
    assert.equal(status('gitlab', 'mcp__gitlab__save_work_item'), 2);
    assert.equal(status('gitlab', 'mcp__gitlab__save_note'), 2);
    assert.equal(status('gitlab', 'mcp__gitlab__save_note', {}, 'comment'), 0);
    assert.equal(status('gitlab', 'mcp__gitlab__link_work_items'), 2);
    assert.equal(status('gitlab', 'mcp__gitlab__get_work_item'), 0);
  });

  it('atlassian camelCase names and execute meta tools', () => {
    assert.equal(status('jira', 'mcp__claude_ai_Atlassian__createJiraIssue'), 2);
    assert.equal(status('jira', 'mcp__claude_ai_Atlassian__transitionJiraIssue'), 2);
    assert.equal(status('jira', 'mcp__claude_ai_Atlassian__addCommentToJiraIssue', {}, 'comment'), 0);
    assert.equal(status('jira', 'mcp__claude_ai_Atlassian__getJiraIssue'), 0);
    assert.equal(status('jira', 'mcp__claude_ai_Atlassian__execute', { name: 'editJiraIssue' }), 2);
    assert.equal(status('jira', 'mcp__claude_ai_Atlassian__executeWrite', { name: 'editJiraIssue' }), 2);
    assert.equal(status('jira', 'mcp__claude_ai_Atlassian__execute', { name: 'getJiraIssue' }), 0);
    assert.equal(status('jira', 'mcp__claude_ai_Atlassian__execute', {}), 2);
    assert.equal(status('jira', 'mcp__claude_ai_Atlassian__executeDestructive', {}), 2);
    assert.equal(status('jira', 'mcp__claude_ai_Atlassian__executeRead', { name: 'editJiraIssue' }), 0);
    assert.equal(status('jira', 'mcp__atlassian__create_issue'), 2);
  });

  it('backlog names', () => {
    assert.equal(status('backlog', 'mcp__backlog__update_issue'), 2);
    assert.equal(status('backlog', 'mcp__backlog__add_issue_comment'), 2);
    assert.equal(status('backlog', 'mcp__backlog__add_issue_comment', {}, 'comment'), 0);
    assert.equal(status('backlog', 'mcp__backlog__get_issues'), 0);
  });

  it('custom matches every tracker server', () => {
    assert.equal(status('custom', 'mcp__github__create_issue'), 2);
    assert.equal(status('custom', 'mcp__gitlab__create_issue'), 2);
    assert.equal(status('custom', 'mcp__atlassian__createJiraIssue'), 2);
    assert.equal(status('custom', 'mcp__backlog__update_issue'), 2);
    assert.equal(status('custom', 'mcp__other__create_issue'), 0);
  });

  it('no tracker block: pass', () => {
    assert.equal(runIn({ name: 'sample' }, mcp('mcp__github__create_issue')).status, 0);
  });
});

describe('MCP names with a provider prefix and later verbs', () => {
  it('a read verb after the provider word is still a read', () => {
    for (const name of ['mcp__atlassian__jira_get_transitions', 'mcp__gitlab__gitlab_get_issue_links', 'mcp__github__github_list_issues']) {
      assert.equal(runIn(cfg('custom', 'readonly'), mcp(name)).status, 0, name);
    }
  });

  it('lock, pin, reprioritize, epic link and worklog tools are writes', () => {
    for (const name of ['mcp__github__lock_issue', 'mcp__github__issue_lock', 'mcp__atlassian__jira_link_to_epic', 'mcp__github__reprioritize_sub_issue', 'mcp__atlassian__jira_add_worklog']) {
      assert.equal(runIn(cfg('custom', 'readonly'), mcp(name)).status, 2, name);
    }
  });
});
