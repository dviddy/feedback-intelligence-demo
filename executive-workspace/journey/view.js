/* Executive journey mapping. The explicit legacy route keeps using Journey Mapping V1. */
(function(root) {
  root.createLinkedJourneyPreview = function(fixture, shadow) {
  const window = root;
  const owner = shadow.ownerDocument;
  const document = { createElement: tag => owner.createElement(tag), createElementNS: (ns, tag) => owner.createElementNS(ns, tag), createTextNode: text => owner.createTextNode(text), get activeElement() { return shadow.activeElement; }, body: shadow };
  const scenarioFields = {
    monthlyVolume: 'Monthly eligible assisted contact volume',
    costPerContact: 'Estimated cost per assisted contact (USD)',
    reductionPercent: 'Hypothetical contact reduction (%)',
  };
  const maxContacts = Number.MAX_SAFE_INTEGER;
  const maxDollars = maxContacts / 200;

  function calculateFinancialScenario(assumptions) {
    const errors = {};
    const inputs = {};
    for (const [key, label] of Object.entries(scenarioFields)) {
      const raw = assumptions[key];
      const value = typeof raw === 'string' ? raw.trim() : raw;
      const decimal = typeof value === 'string' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value);
      const numeric = decimal || typeof value === 'number' ? Number(value) : NaN;
      if (value === '' || value === undefined || value === null) errors[key] = 'Enter an assumption.';
      else if (!Number.isFinite(numeric)) errors[key] = 'Enter a finite number using digits and a decimal point.';
      else if (key === 'reductionPercent' && (numeric < 0 || numeric > 100)) errors[key] = 'Enter a percentage from 0 to 100.';
      else if (numeric < 0) errors[key] = 'Enter zero or a positive number.';
      else if (numeric > (key === 'costPerContact' ? maxDollars : maxContacts) ||
        (decimal && numeric === 0 && /[1-9]/.test(value))) errors[key] = `${label} is outside the supported calculation range.`;
      else inputs[key] = numeric === 0 ? 0 : numeric;
    }
    if (Object.keys(errors).length) return { errors, results: null };

    const { monthlyVolume, costPerContact, reductionPercent } = inputs;
    const monthlyContacts = monthlyVolume * (reductionPercent / 100);
    const annualContacts = monthlyContacts * 12;
    const monthlyGross = monthlyContacts * costPerContact;
    const annualGross = monthlyGross * 12;
    if (!Number.isFinite(annualContacts) || annualContacts > maxContacts ||
      !Number.isFinite(annualGross) || annualGross > maxDollars ||
      (monthlyVolume > 0 && reductionPercent > 0 && (monthlyContacts === 0 || (costPerContact > 0 && monthlyGross === 0)))) {
      return { errors: { calculation: 'The result is outside the supported calculation range. Adjust your assumptions.' }, results: null };
    }
    return { errors, results: { monthlyContacts, annualContacts, monthlyGross, annualGross } };
  }

  const isReady = () => Boolean(fixture && window.FEEDBACK_JOURNEY_MODEL_V2 && window.FEEDBACK_JOURNEY_METRICS_V2 && window.FEEDBACK_JOURNEY_IMPROVEMENT_V2);
  const load = () => isReady() ? Promise.resolve() : Promise.reject(new Error('Linked journey modules unavailable'));

  function node(tag, text, className) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;
    return element;
  }
  function button(text, action, className = 'journey-v2-link') {
    const control = node('button', text, className);
    control.type = 'button';
    control.addEventListener('click', action);
    return control;
  }

  const number = new Intl.NumberFormat('en-US');
  const percentage = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 });
  const countText = value => number.format(value);
  const valueText = metric => metric.availability === 'available'
    ? (metric.unit === 'share' ? percentage.format(metric.value) : countText(metric.value))
    : 'Unavailable';

  function ratioText(metric, population) {
    const { numerator, denominator } = metric.membership;
    if (!denominator?.memberIds.length) return `No ${population} in this period`;
    return `${countText(numerator.memberIds.length)} of ${countText(denominator.memberIds.length)} ${population}`;
  }

  const exclusionLabels = {
    missingClassification: 'Classification missing',
    occurredAfterCutoff: 'Event after reporting cutoff',
    knownAfterCutoff: 'Evidence arrived after cutoff',
    anchorUnavailable: 'Interaction unavailable at cutoff',
    supportUnavailable: 'Supporting evidence unavailable',
    unavailableAtCutoff: 'Outcome unavailable at cutoff',
    unrecorded: 'Outcome unrecorded',
    unknown: 'Outcome recorded as unknown',
    conflicting: 'Conflicting outcomes',
    outsidePeriod: 'Outside reporting period',
    feedbackAfterCutoff: 'Feedback after reporting cutoff',
    journeyNotSelected: 'Journey outside this selection',
    sequenceGap: 'Gap in recorded interactions',
    unknownOriginTouchpoint: 'Starting touchpoint unrecorded',
    unknownDestinationTouchpoint: 'Ending touchpoint unrecorded',
    missingEpisodeStartTimestamp: 'Journey start time unrecorded',
    missingResolutionTimestamp: 'Resolution time unrecorded',
    resolutionAfterCutoff: 'Resolution after reporting cutoff',
    negativeDuration: 'Resolution earlier than recorded start',
    issueUnresolved: 'Issue unresolved',
    'issueResolution:unknown': 'Resolution recorded as unknown',
    'issueResolution:unrecorded': 'Resolution unrecorded',
    'issueResolution:unavailableAtCutoff': 'Resolution unavailable at cutoff',
    'issueResolution:conflicting': 'Conflicting resolution evidence',
  };

  const populationUnits = {
    episode: 'journey', interaction: 'interaction', expression: 'expression', evidenceRecord: 'record',
    assistedContact: 'assisted contact', attempt: 'attempt', adjacentPair: 'adjacent interaction pair', handoff: 'handoff',
  };
  function evidenceGroups(metric) {
    const { numerator, denominator } = metric.membership;
    const calculation = metric.excluded.calculation;
    const excluded = new Map();
    for (const entry of [...calculation, ...Object.values(metric.excluded.projection).flat()]) {
      const id = entry.id ?? entry.evidenceRecordId ?? entry.interactionId ?? entry.assertionId ?? entry.episodeId;
      if (!id) continue;
      const reasons = excluded.get(id) ?? new Set();
      for (const reason of entry.reasons) reasons.add(exclusionLabels[reason] ?? reason);
      excluded.set(id, reasons);
    }
    const components = metric.membership.components ?? {};
    const group = (label, membership) => ({
      label, unit: metric.populationUnit, ids: membership.memberIds, records: membership.evidenceRecordIds, assertions: membership.assertionIds,
    });
    const unit = populationUnits[metric.populationUnit] ?? 'item';
    return [
      group(`Supporting ${unit}s`, numerator),
      ...(denominator ? [group(`All eligible ${unit}s`, denominator)] : []),
      ...Object.entries(components).map(([name, membership]) => group(name[0].toUpperCase() + name.slice(1), membership)),
      { label: 'Excluded or unknown', ids: [...excluded.keys()], records: calculation.flatMap(row => row.evidenceRecordIds),
        assertions: calculation.flatMap(row => row.assertionIds ?? []), excluded },
    ];
  }

  let activeDrawer;
  const displayLabel = value => value[0].toUpperCase() + value.slice(1);
  const expressionLabels = { thought: 'Thought', concern: 'Concern', expectation: 'Expectation', emotion: 'Expressed emotion' };
  const interactionResults = { succeeded: 'Succeeded', failed: 'Failed', partial: 'Partial result', pending: 'Pending', unknown: 'Unknown result' };
  const eventLabels = {
    queueEntered: 'Entered queue', queueAbandoned: 'Left queue', callbackRequested: 'Callback requested',
    callbackCompleted: 'Callback completed', recoveryConfirmed: 'Recovery confirmed', caseReopened: 'Journey reopened', handoffRecorded: 'Handoff recorded',
  };
  const timestampText = value => value ? `${dateText(value.slice(0,10))} (date only)` : 'Occurrence time unavailable';
  const dateText = value => reportDates.format(new Date(`${value}T00:00:00Z`));
  const pathCoverage = {
    complete: 'Complete recorded path', partial: 'Partial recorded path',
    unknown: 'Path coverage unknown', notApplicable: 'Path coverage not applicable',
  };
  const groupRecordIds = refs => refs.map(ref => ref.recordId);

  function evidencePanel(id, lookup, { observed, metrics, assertions, period }) {
    const journeyName = observed.definition.name;
    const eligible = observed.evidence.membership.eligible;
    const recordIds = new Set(eligible.evidenceRecordIds);
    const records = new Map([...recordIds].map(recordId => [recordId, lookup.get(recordId)]).filter(([, record]) => record));
    const episodes = new Map(observed.episodes.map(episode => [episode.episodeId, episode]));
    const stageNames = new Map(observed.definition.referenceStages.map(stage => [stage.stageId, stage.name]));
    const channels = new Map(metrics.channelChanges.changes.map(row => [row.destinationInteractionId, row]));
    const primaryRows = new Map();
    const expressionRows = new Map();
    for (const episode of observed.episodes) {
      for (const row of episode.interactions) {
        for (const ref of row.evidenceRefs) {
          const matches = primaryRows.get(ref.recordId) ?? [];
          matches.push(row);
          primaryRows.set(ref.recordId, matches);
        }
        for (const expression of row.expressions) {
          for (const ref of expression.evidenceRefs) {
            const matches = expressionRows.get(ref.recordId) ?? [];
            if (!matches.includes(row)) matches.push(row);
            expressionRows.set(ref.recordId, matches);
          }
        }
      }
    }
    const plural = (value, unit) => `${countText(value)} ${unit}${value === 1 ? '' : 's'}`;
    const classificationTags = row => [
      ['Sentiment', row.sentiment], ['Effort', row.effort], ['Priority', row.priority],
    ].filter(([, value]) => value !== undefined);
    function classifications(labels) {
      const tags = node('ul', undefined, 'journey-v2-source-tags');
      tags.setAttribute('aria-label', 'Recorded classifications');
      for (const [label, value] of labels) {
        const item = node('li', `${label} · ${displayLabel(value)}`);
        item.dataset.tone = label === 'Priority' ? 'neutral' : value;
        tags.append(item);
      }
      return tags;
    }
    const sourceNames = {
      syntheticFeedback: 'Member feedback · Synthetic', syntheticEvent: 'Service event · Synthetic',
      syntheticDiagnostic: 'Diagnostic observation · Synthetic',
    };
    const stageName = row => stageNames.get(row.stageId) ?? 'Unclassified stage';
    const panel = node('dialog', undefined, 'journey-v2-evidence');
    panel.id = id;
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    const heading = node('h5');
    heading.id = `${id}-title`;
    heading.tabIndex = -1;
    panel.setAttribute('aria-labelledby', heading.id);
    const header = node('div', undefined, 'journey-v2-evidence-header');
    const title = node('div');
    const context = node('p', undefined, 'journey-v2-evidence-context');
    const periodLabel = node('p', period, 'journey-v2-evidence-period');
    const finding = node('p', undefined, 'journey-v2-evidence-finding');
    title.append(context, heading, finding, periodLabel);
    const closeButton = button('Close drawer', () => close(true), 'journey-v2-evidence-close');
    const backButton = button('Back', back, 'journey-v2-evidence-back');
    const scroller = node('div', undefined, 'journey-v2-evidence-scroll');
    const frames = [];
    let trigger;
    const observer = new MutationObserver(() => {
      if (!panel.isConnected || panel.closest('[hidden]')) close();
    });
    const drawer = { panel, close };

    function close(restoreFocus = false) {
      if (!trigger) return;
      const origin = trigger;
      trigger = undefined;
      observer.disconnect();
      if (activeDrawer === drawer) activeDrawer = undefined;
      if (frames.at(-1)?.kind === 'stage') frames.at(-1).scrollTop = scroller.scrollTop;
      if (typeof panel.close === 'function' && panel.open) panel.close();
      else panel.removeAttribute('open');
      panel.hidden = true;
      for (const frame of frames) {
        if (frame.returnFocus?.hasAttribute('aria-expanded')) frame.returnFocus.setAttribute('aria-expanded', 'false');
        delete frame.returnFocus;
      }
      frames.length = 0;
      scroller.replaceChildren();
      origin.setAttribute('aria-expanded', 'false');
      if (restoreFocus && origin.isConnected) origin.focus({ preventScroll: true });
    }

    const frameLabels = { stage: 'Stage investigation', journey: 'Individual journey', evidence: 'Supporting evidence' };
    function showFrame(frame, focus = heading) {
      context.textContent = `${frameLabels[frame.kind]} · ${journeyName}`;
      heading.textContent = frame.label;
      finding.textContent = frame.summary;
      finding.hidden = !frame.summary;
      backButton.hidden = frames.length < 2;
      backButton.textContent = `← Back to ${(frameLabels[frames.at(-2)?.kind] ?? '').toLowerCase()}`;
      scroller.replaceChildren(frame.content);
      scroller.scrollTop = frame.scrollTop ?? 0;
      focus.focus({ preventScroll: true });
    }

    function push(frame, origin) {
      const current = frames.at(-1);
      current.scrollTop = scroller.scrollTop;
      current.returnFocus = origin;
      if (origin.hasAttribute('aria-expanded')) origin.setAttribute('aria-expanded', 'true');
      frames.push(frame);
      showFrame(frame);
    }

    function back() {
      if (frames.length < 2) return;
      frames.pop();
      const frame = frames.at(-1);
      const origin = frame.returnFocus;
      if (origin?.hasAttribute('aria-expanded')) origin.setAttribute('aria-expanded', 'false');
      delete frame.returnFocus;
      showFrame(frame, origin);
    }

    function dismiss(event) {
      event.preventDefault();
      close(true);
    }

    header.append(title, closeButton);
    panel.addEventListener('cancel', dismiss);
    panel.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        dismiss(event);
        return;
      }
      if (event.key !== 'Tab') return;
      const items = [...panel.querySelectorAll('button:not(:disabled), summary')].filter(item => {
        if (item.closest('[hidden]')) return false;
        for (let parent = item.parentElement; parent && parent !== panel; parent = parent.parentElement) {
          if (parent.matches('details:not([open])') && item !== parent.firstElementChild) return false;
        }
        return true;
      });
      const first = items[0];
      const last = items.at(-1);
      if (event.shiftKey ? document.activeElement === first || document.activeElement === heading : document.activeElement === last) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus({ preventScroll: true });
      }
    });
    panel.append(header, backButton, scroller);

    function showGroup(group, controls, selected, passages, body) {
      for (const control of controls) control.setAttribute('aria-pressed', String(control === selected));
      const cards = [...new Set(group.records)].map(recordId => records.get(recordId)).filter(Boolean);
      const membership = node('details', undefined, 'journey-v2-membership');
      const memberList = node('ul');
      membership.append(node('summary', 'Record details'), memberList);
      membership.addEventListener('toggle', () => {
        if (!membership.open || memberList.childElementCount) return;
        for (const member of group.ids) {
          const reasons = group.excluded?.get(member);
          memberList.append(node('li', reasons ? `${member} · ${[...reasons].join(', ')}` : member));
        }
      });
      const count = node('p', undefined, 'journey-v2-note');
      count.setAttribute('role', 'status');
      const list = node('div', undefined, 'journey-v2-records');
      let visible = 0;
      const more = button('Show more evidence', appendBatch);
      function appendBatch() {
        for (const record of cards.slice(visible, visible + 10)) {
          const card = node('article', undefined, 'journey-v2-record');
          card.dataset.recordId = record.recordId;
          card.dataset.namespace = record.datasetNamespace;
          const supplemental = record.recordId.startsWith('JDEMO2-supplemental-');
          const sourceName = record.sourceLabel || sourceNames[record.sourceType];
          const owner = episodes.get(record.episodeId);
          const matches = (supplemental ? expressionRows : primaryRows).get(record.recordId) ?? [];
          const row = matches.length === 1 ? matches[0] : undefined;
          const sameTime = row?.occurredAt && Date.parse(row.occurredAt) === Date.parse(record.knownAt);
          const copy = node('p');
          const rawText = record.text ?? '';
          const spans = passages.filter(item => item.recordId === record.recordId).map(item => item.span)
            .sort((a, b) => a.start - b.start || a.end - b.end);
          const ranges = [];
          for (const { start, end } of spans) {
            const previous = ranges.at(-1);
            if (previous && start < previous.end) previous.end = Math.max(previous.end, end);
            else ranges.push({ start, end });
          }
          let cursor = 0;
          for (const { start, end } of ranges) {
            copy.append(rawText.slice(cursor, start), node('mark', rawText.slice(start, end), 'journey-v2-passage'));
            cursor = end;
          }
          copy.append(rawText.slice(cursor));
          const details = node('details', undefined, 'journey-v2-record-details');
          details.append(node('summary', 'Record details'), node('small', `Evidence record ID · ${record.recordId}`),
            node('small', `Journey instance ID · ${record.episodeId}`), node('small', `Dataset · ${record.datasetNamespace}`));
          const observations = group.observationsByRecord?.get(record.recordId);
          if (observations) {
            card.append(node('small', [...new Set(observations.map(stageName))].join(' · ')));
            for (const { interactionId } of observations) details.append(node('small', `Interaction ID · ${interactionId}`));
          }
          card.append(node('strong', sourceName), copy);
          if (row?.occurredAt) card.append(node('small', `Occurred ${timestampText(row.occurredAt)}`));
          if (!sameTime) card.append(node('small', `Available ${timestampText(record.knownAt)}`));
          if (row) {
            if (row.touchpoint) card.append(node('small', row.touchpoint));
            const labels = supplemental ? [] : classificationTags(row);
            if (labels.length) card.append(classifications(labels));
          }
          if (record.eventKind) card.append(node('small', eventLabels[record.eventKind]));
          if (row?.interactionOutcome?.evidenceRefs.some(ref => ref.recordId === record.recordId)) {
            card.append(node('small', `Interaction outcome · ${interactionResults[row.interactionOutcome.value]}`));
          }
          if (owner && !frames.some(frame => frame.episodeId === owner.episodeId)) card.append(explore(owner));
          card.append(details);
          list.append(card);
        }
        visible = Math.min(visible + 10, cards.length);
        const recordLabel = visible < cards.length
          ? `${countText(visible)} of ${plural(cards.length, 'supporting record')}`
          : plural(cards.length, 'supporting record');
        const unit = populationUnits[group.unit];
        count.textContent = unit && (group.unit !== 'evidenceRecord' || group.ids.length !== cards.length)
          ? `${plural(group.ids.length, unit)} · ${recordLabel}`
          : recordLabel;
        const wasFocused = document.activeElement === more;
        more.hidden = visible >= cards.length;
        if (wasFocused && more.hidden) (selected ?? heading).focus();
      }
      body.replaceChildren(count);
      if (group.ids.length && (group.unit !== 'evidenceRecord' || group.excluded)) body.append(membership);
      if (!cards.length) body.append(node('p', 'No eligible evidence records for this population.', 'journey-v2-note'));
      const applicable = [...new Set(group.assertions)].map(assertionId => assertions.get(assertionId)).filter(Boolean);
      if (applicable.length) {
        const disclosure = node('details', undefined, 'journey-v2-assertions');
        const assertionList = node('ul');
        disclosure.append(node('summary', 'Outcome assertions'), assertionList);
        disclosure.addEventListener('toggle', () => {
          if (!disclosure.open || assertionList.childElementCount) return;
          for (const assertion of applicable) {
            const item = node('li');
            const label = dimensionLabels[assertion.dimension] ?? assertion.dimension;
            item.dataset.assertionId = assertion.assertionId;
            const details = node('details', undefined, 'journey-v2-record-details');
            details.append(node('summary', 'Record details'), node('small', `Journey instance ID · ${assertion.episodeId}`),
              node('small', `Assertion ID · ${assertion.assertionId}`));
            const owner = episodes.get(assertion.episodeId);
            item.append(node('strong', `${label} · ${outcomeLabels[assertion.value] ?? assertion.value}`));
            if (owner && !frames.some(frame => frame.episodeId === owner.episodeId)) item.append(explore(owner));
            item.append(details);
            assertionList.append(item);
          }
        });
        body.append(disclosure);
      }
      body.append(list, more);
      appendBatch();
    }

    function explore(episode) {
      const action = button('Explore Individual Journey', () => push(journeyFrame(episode), action), 'journey-v2-drawer-action');
      action.dataset.exploreJourney = episode.episodeId;
      return action;
    }

    function evidenceLink(label, refs, unit, ids, assertionIds = [], summary = '') {
      const linked = refs.filter(ref => records.get(ref.recordId)?.datasetNamespace === ref.datasetNamespace);
      if (!linked.length) return undefined;
      const action = button(label, () => push(evidenceFrame(label, [{
        label: 'Supporting records', unit, ids, records: groupRecordIds(linked), assertions: assertionIds,
      }], linked.filter(ref => ref.span), summary), action), 'journey-v2-link journey-v2-timeline-source');
      return action;
    }

    function appendClaim(target, label, claim, unit, memberId) {
      const entry = node('div', undefined, 'journey-v2-case-claim');
      entry.append(node('strong', label), node('p', claim.summary));
      const action = evidenceLink(`${label} evidence`, claim.evidenceRefs, unit, [memberId], [], claim.summary);
      if (action) entry.append(action);
      target.append(entry);
    }

    function journeyFrame(episode) {
      const content = node('div', undefined, 'journey-v2-individual');
      const coverage = pathCoverage[episode.coverage.capture.path];
      content.append(node('p', `Feedback date · ${dateText(episode.feedbackDate)}`, 'journey-v2-case-date'),
        node('p', `${plural(episode.counts.interactionCount, 'recorded interaction')} · ${coverage}`, 'journey-v2-case-coverage'));
      const details = node('details', undefined, 'journey-v2-record-details');
      details.append(node('summary', 'Record details'), node('small', `Journey instance ID · ${episode.episodeId}`),
        node('small', `Dataset · ${observed.evidence.datasetNamespace}`),
        node('small', `Observed through ${timestampText(episode.effectiveCutoff)}`));
      content.append(details);
      if (episode.objective) appendClaim(content, 'Member objective', episode.objective, 'episode', episode.episodeId);
      for (const claim of episode.expectations) appendClaim(content, 'Journey-level expectation', claim, 'episode', episode.episodeId);
      content.append(outcomeHistory(episode), interactionTimeline(episode));
      return { kind: 'journey', label: 'Individual Member Journey', summary: 'Linked synthetic interactions for one recorded experience.', content, episodeId: episode.episodeId };
    }

    function outcomeHistory(episode) {
      const section = node('section', undefined, 'journey-v2-case-section');
      section.append(node('h6', 'Independent journey outcomes'));
      const latest = node('div', undefined, 'journey-v2-case-outcomes');
      for (const [dimension, result] of Object.entries(episode.outcomes)) {
        const label = dimensionLabels[dimension];
        const value = outcomeLabels[result.value ?? result.status];
        const item = node('div', undefined, 'journey-v2-case-outcome');
        item.dataset.dimension = dimension;
        item.dataset.status = result.status;
        item.append(node('span', label), node('strong', value, `journey-v2-case-tone-${outcomeTones[result.value] ?? 'neutral'}`));
        const current = episode.outcomeAssertions.filter(row => result.assertionIds?.includes(row.assertionId));
        const action = evidenceLink(`${label} evidence`, current.flatMap(row => row.evidenceRefs), 'episode',
          [episode.episodeId], current.map(row => row.assertionId), value);
        if (action) item.append(action);
        latest.append(item);
      }
      section.append(latest);
      if (episode.outcomeAssertions.length) {
        const rows = new Map(episode.interactions.map(row => [row.interactionId, row]));
        const history = node('details', undefined, 'journey-v2-case-history');
        const list = node('ol');
        for (const assertion of episode.outcomeAssertions) {
          const anchor = rows.get(assertion.interactionId);
          const label = dimensionLabels[assertion.dimension];
          const phrase = `${label} · ${outcomeLabels[assertion.value]}`;
          const latestAssertion = episode.outcomes[assertion.dimension].assertionIds?.includes(assertion.assertionId);
          const item = node('li');
          item.dataset.assertionId = assertion.assertionId;
          item.append(node('strong', phrase), node('small',
            `Interaction ${anchor.sequence} · ${timestampText(assertion.occurredAt ?? anchor.occurredAt)}${latestAssertion ? ' · Current evidence' : ''}`));
          const action = evidenceLink(`${label} assertion evidence`, assertion.evidenceRefs, 'episode',
            [episode.episodeId], [assertion.assertionId], phrase);
          if (action) item.append(action);
          list.append(item);
        }
        history.append(node('summary', 'Eligible outcome history'), list);
        section.append(history);
      }
      return section;
    }

    function interactionTimeline(episode) {
      const section = node('section', undefined, 'journey-v2-case-section');
      section.append(node('h6', 'Observed interactions'),
        node('p', 'Interactions follow recorded sequence. Some positions may have no eligible record.', 'journey-v2-note'));
      if (!episode.interactions.length) {
        section.append(node('p', 'No eligible interactions for this journey in the selected period.', 'journey-v2-note'));
        return section;
      }
      const list = node('ol', undefined, 'journey-v2-timeline');
      const contacts = new Map();
      for (const row of episode.interactions) {
        if (row.assistedContactId) contacts.set(row.assistedContactId, (contacts.get(row.assistedContactId) ?? 0) + 1);
      }
      let previous = 0;
      for (const row of episode.interactions) {
        const item = node('li', undefined, 'journey-v2-timeline-item');
        item.value = row.sequence;
        item.dataset.sequence = String(row.sequence);
        item.dataset.interactionId = row.interactionId;
        if (row.sequence > previous + 1) {
          const from = previous + 1;
          item.append(node('p', row.sequence === from + 1
            ? `No eligible record at position ${from}` : `No eligible records at positions ${from}–${row.sequence - 1}`, 'journey-v2-sequence-gap'));
        }
        previous = row.sequence;
        const title = `Interaction ${row.sequence} · ${stageName(row)}`;
        item.append(node('strong', title), node('p', [timestampText(row.occurredAt), row.touchpoint, row.isEarlierContext ? 'Earlier linked context' : undefined].filter(Boolean).join(' · '), 'journey-v2-timeline-meta'));
        if (row.memberAction) item.append(node('p', row.memberAction.summary, 'journey-v2-timeline-action'));
        const labels = classificationTags(row);
        if (labels.length) item.append(classifications(labels));
        const result = row.interactionOutcome;
        if (result) item.append(node('p', `Interaction outcome · ${interactionResults[result.value]}`, 'journey-v2-timeline-meta'));
        const baseRefs = [...row.evidenceRefs, ...(row.memberAction?.evidenceRefs ?? []), ...(result?.evidenceRefs ?? [])];
        const primary = evidenceLink('View interaction evidence', baseRefs, 'interaction', [row.interactionId], [], title);
        if (primary) item.append(primary);

        const additional = node('div');
        for (const expression of row.expressions) appendClaim(additional, expressionLabels[expression.kind], expression, 'interaction', row.interactionId);
        const facts = [
          [row.attempt, row.attempt?.ordinal > 1 ? `Repeat attempt · ${row.attempt.ordinal}` : 'Recorded attempt · 1'],
          [row.handoff, row.handoff ? `Explicit handoff · ${row.handoff.fromTouchpoint} → ${row.handoff.toTouchpoint}${row.handoff.targetAvailability ? ' · receiving interaction unavailable at cutoff' : ''}` : ''],
          [row.event, eventLabels[row.event?.kind]],
        ];
        if (row.assistedContactId) {
          const count = contacts.get(row.assistedContactId);
          facts.push([row, count > 1 ? `Recorded assisted contact · ${plural(count, 'eligible interaction')} in this contact` : 'Recorded assisted contact']);
        }
        const change = channels.get(row.interactionId);
        for (const [claim, label] of facts) {
          if (!claim || claim.kind === 'handoffRecorded' && row.handoff) continue;
          const action = evidenceLink(label, claim.evidenceRefs, 'interaction', [row.interactionId]);
          additional.append(action ?? node('p', label));
        }
        if (change) {
          const label = `Recorded channel change · ${change.origin} → ${change.destination}`;
          const refs = change.evidenceRecordIds.map(recordId => ({ recordId, datasetNamespace: observed.evidence.datasetNamespace }));
          const action = evidenceLink(label, refs, 'interaction', [change.originInteractionId, change.destinationInteractionId]);
          if (action) additional.append(action);
        }
        if (additional.childElementCount) {
          const disclosure = node('details', undefined, 'journey-v2-timeline-more');
          disclosure.append(node('summary', 'Expressions and recorded events'), additional);
          item.append(disclosure);
        }
        const details = node('details', undefined, 'journey-v2-record-details');
        details.append(node('summary', 'Record details'), node('small', `Interaction ID · ${row.interactionId}`));
        if (Date.parse(row.occurredAt) !== Date.parse(row.knownAt)) {
          details.append(node('small', `Available ${timestampText(row.knownAt)}`));
        }
        if (row.assistedContactId) details.append(node('small', `Assisted contact ID · ${row.assistedContactId}`));
        item.append(details);
        list.append(item);
      }
      section.append(list);
      return section;
    }

    function evidenceFrame(label, groups, passages = [], summary = '') {
      const content = node('div');
      const tabs = node('div', undefined, 'journey-v2-evidence-tabs');
      tabs.setAttribute('role', 'group');
      tabs.setAttribute('aria-label', 'Evidence populations');
      const body = node('div');
      const choices = groups.length > 1
        ? groups.map((group, index) => button(group.label, () => showGroup(group, choices, choices[index], passages, body)))
        : [];
      tabs.hidden = choices.length === 0;
      tabs.append(...choices);
      content.append(tabs, body);
      showGroup(groups[0], choices, choices[0], passages, body);
      return { kind: 'evidence', label, summary, content };
    }

    function open(frame, source) {
      if (!source.isConnected) return;
      if (panel.contains(source)) {
        push(frame, source);
        return;
      }
      activeDrawer?.close();
      trigger = source;
      source.setAttribute('aria-expanded', 'true');
      source.focus({ preventScroll: true });
      activeDrawer = drawer;
      panel.hidden = false;
      frames.push(frame);
      showFrame(frame, source);
      if (typeof panel.showModal === 'function') panel.showModal();
      else panel.setAttribute('open', '');
      scroller.scrollTop = frame.scrollTop ?? 0;
      heading.focus({ preventScroll: true });
      observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    }

    function bind(control) {
      control.setAttribute('aria-controls', id);
      control.setAttribute('aria-haspopup', 'dialog');
      control.setAttribute('aria-expanded', 'false');
    }

    function openControl(label, groupsForSource, content, className, passages, summary = '') {
      const values = content.filter(element => element.getAttribute('aria-hidden') !== 'true')
        .map(element => element.getAttribute('aria-label') ?? element.textContent.trim())
        .filter(text => text && text !== label);
      const source = button(undefined, () => {
        open(evidenceFrame(label, groupsForSource(), passages, summary || values.join(' · ')), source);
      }, className);
      bind(source);
      source.title = 'View supporting evidence';
      source.setAttribute('aria-label', [`View evidence for ${label}`, ...values].join(' · '));
      source.append(...content);
      return source;
    }
    function control(label, metric, content, className = 'journey-v2-link', passages = []) {
      const { numerator, denominator } = metric.membership;
      const population = populationUnits[metric.populationUnit];
      const values = content.map(element => element.textContent.trim());
      const needsRatio = population && denominator?.memberIds.length
        && !values.some(value => / of |n = | classified/.test(value));
      let summary = '';
      if (needsRatio) {
        const count = numerator.memberIds.length;
        const measureCount = plural(count, population);
        const ratio = `${countText(count)} of ${countText(denominator.memberIds.length)} eligible ${population}${denominator.memberIds.length === 1 ? '' : 's'}`;
        summary = [...values.filter(value => value && value !== label && value !== measureCount), ratio].join(' · ');
      }
      const source = openControl(label, () => evidenceGroups(metric), content, className, passages, summary);
      source.dataset.metric = metric.metricId;
      return source;
    }

    function sources(label, content, ids, refs) {
      const eligible = refs.filter(ref => records.get(ref.recordId)?.datasetNamespace === ref.datasetNamespace);
      return openControl(label, () => [{
        label: 'Source evidence', ids, records: eligible.map(ref => ref.recordId), assertions: [],
      }], [node('span', content)], 'journey-v2-link journey-v2-matrix-link', eligible.filter(ref => ref.span), content);
    }
    function opportunitySources(opportunity, summary) {
      const observationsByRecord = new Map();
      const passages = [];
      for (const observation of opportunity.observations) {
        for (const ref of observation.sources) {
          passages.push(ref);
          const observations = observationsByRecord.get(ref.recordId) ?? new Map();
          observations.set(observation.interactionId, observation);
          observationsByRecord.set(ref.recordId, observations);
        }
      }
      const group = {
        label: 'Supporting interactions', unit: 'interaction',
        ids: opportunity.observations.map(row => row.interactionId),
        records: [...observationsByRecord.keys()], assertions: [],
        observationsByRecord: new Map([...observationsByRecord].map(([id, rows]) => [id, [...rows.values()]])),
      };
      return openControl(opportunity.recommendation.proposedImprovement, () => [group],
        [node('span', 'View Supporting Evidence')], 'journey-v2-link journey-v2-opportunity-evidence', passages, summary);
    }
    return { panel, close, control, sources, opportunitySources, open, bind, activeTrigger: () => trigger };
  }

  function stageSummary(target, stage, evidence, totalStages) {
    const stageName = stage.referenceStage.name;
    const reach = stage.recordedReach;
    const interactions = stage.sentiment.total;
    const facts = node('div', undefined, 'journey-v2-stage-facts');
    facts.append(evidence.control(`${stageName} recorded interactions`, interactions, [
      node('span', `${valueText(interactions)} recorded interactions`),
    ]), evidence.control(`${stageName} recorded reach`, reach, [
      node('span', `${ratioText(reach, 'selected journeys')} · ${valueText(reach)} recorded reach`),
    ]));
    const index = stage.sentimentIndex;
    const indexLabel = plotted(index) ? indexText(index.value)
      : index.availability === 'available' ? 'Limited evidence' : 'Unavailable';
    const indexCoverage = index.availability === 'available' && !plotted(index)
      ? ` · recorded index ${indexText(index.value)}` : '';
    facts.append(
      evidence.control(`${stageName} · Stage sentiment index`, index,
        [node('span', `Sentiment index ${indexLabel} · ${countText(index.coverage.validCount)} classified${indexCoverage}`)]),
      evidence.control(`${stageName} · High-effort share`, stage.highEffortShare,
        [node('span', `${valueText(stage.highEffortShare)} high effort · ${ratioText(stage.highEffortShare, 'classified interactions')}`)]),
    );
    target.append(node('p', `Reference stage ${stage.referenceStage.referenceOrder} of ${totalStages}`, 'journey-v2-note'), facts);
    if (interactions.value === 0) {
      target.append(node('p', 'No recorded observations at this reference stage in the selected period.', 'journey-v2-note'));
      return;
    }

    const grid = node('div', undefined, 'journey-v2-coverage-grid');
    for (const [name, distribution] of [['Sentiment', stage.sentiment], ['Effort', stage.effort], ['Priority', stage.priority]]) {
      const column = node('section', undefined, 'journey-v2-coverage');
      column.append(node('h6', name), evidence.control(`${stageName} · Classified ${name.toLowerCase()}`, distribution.valid,
        [node('span', `${valueText(distribution.valid)} of ${valueText(interactions)} classified`)], 'journey-v2-link journey-v2-stage-classified'));
      for (const [key, metric] of Object.entries(distribution.buckets)) {
        const label = key[0].toUpperCase() + key.slice(1);
        column.append(evidence.control(`${stageName} ${name.toLowerCase()} · ${label.toLowerCase()}`, metric.count, [
          node('span', label), node('strong', valueText(metric.count)),
        ], `journey-v2-bucket journey-v2-${name.toLowerCase()}-${key}`));
      }
      column.append(evidence.control(`${stageName} missing ${name.toLowerCase()}`, distribution.missing, [
        node('span', 'Missing classification'), node('strong', valueText(distribution.missing)),
      ], 'journey-v2-bucket journey-v2-missing'));
      grid.append(column);
    }
    const details = node('details', undefined, 'journey-v2-stage-measures');
    details.append(node('summary', 'Sentiment, effort and priority distributions'), grid,
      node('p', 'Each measure uses its classified interactions. The sentiment index subtracts negative from positive observations and divides by the classified sentiment count.', 'journey-v2-note'));
    details.addEventListener('toggle', () => {
      if (!details.open && grid.contains(evidence.activeTrigger())) evidence.close();
    });
    return details;
  }

  const reportDates = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const indexFormat = new Intl.NumberFormat('en-US', { signDisplay: 'exceptZero', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const effortLevels = ['low', 'medium', 'high'];
  const indexText = value => value === 0 ? '0' : indexFormat.format(value).replace('-', '−');
  const plotted = metric => metric.availability === 'available' && metric.displayQualification.status === 'qualified';
  // Reserve 8% above and below the linear scale for the plotted marker.
  const plotY = value => 50 - value * 42;

  function periodText(period, fallback) {
    const dates = period ? [period.startDate, period.endDate] : fallback.match(/\d{4}-\d{2}-\d{2}/g);
    if (!dates || dates.length !== 2) return fallback;
    const range = reportDates.formatRange(...dates.map(date => new Date(`${date}T00:00:00Z`))).replace(/\s/g, ' ');
    return period ? range : `${range} · All Data`;
  }

  function svgNode(tag, attributes = {}) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
    return element;
  }

  function sentimentTick(value, className) {
    const tone = value > 0 ? 'positive' : value < 0 ? 'negative' : 'neutral';
    const tick = node('span', value > 0 ? '+1' : value < 0 ? '−1' : '0', className);
    tick.dataset.tone = tone;
    tick.style.top = `${plotY(value)}%`;
    const face = svgNode('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true', focusable: 'false' });
    face.classList.add('journey-v2-sentiment-face');
    face.dataset.expression = value > 0 ? 'happy' : value < 0 ? 'sad' : 'neutral';
    const mouth = value > 0 ? 'M6.7 11.6 Q10 15.4 13.3 11.6'
      : value < 0 ? 'M6.7 13.6 Q10 10 13.3 13.6' : 'M7 12.5 H13';
    face.append(svgNode('circle', { cx: 10, cy: 10, r: 8.2 }),
      svgNode('path', { d: 'M7.1 7.5h.1 M12.8 7.5h.1' }), svgNode('path', { d: mouth }));
    tick.prepend(face);
    return tick;
  }

  function sentimentTrace(stages) {
    const svg = svgNode('svg');
    svg.classList.add('journey-v2-trace');
    svg.setAttribute('viewBox', '0 0 1000 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const line = (x1, y1, x2, y2, kind) => {
      const segment = svgNode('line', { x1, y1, x2, y2, 'vector-effect': 'non-scaling-stroke' });
      segment.dataset.kind = kind;
      svg.append(segment);
      return segment;
    };
    const middle = plotY(0);
    for (const [zone, top, bottom] of [['positive', plotY(1), middle], ['negative', middle, plotY(-1)]]) {
      const band = svgNode('rect', { x: 0, y: top, width: 1000, height: bottom - top });
      band.dataset.zone = zone;
      svg.append(band);
    }
    [1, 0, -1].forEach(value => line(0, plotY(value), 1000, plotY(value), value === 0 ? 'baseline' : 'bound'));
    const x = index => (index + .5) * 1000 / stages.length;
    for (let index = 1; index < stages.length; index++) {
      const from = stages[index - 1].sentimentIndex;
      const to = stages[index].sentimentIndex;
      if (!plotted(from) || !plotted(to)) continue;
      const segment = line(x(index - 1), plotY(from.value), x(index), plotY(to.value), 'connection');
      segment.dataset.fromStage = stages[index - 1].referenceStage.stageId;
      segment.dataset.toStage = stages[index].referenceStage.stageId;
    }
    return svg;
  }

  function sentimentCell(stage, evidence) {
    const metric = stage.sentimentIndex;
    const available = metric.availability === 'available';
    const plot = node('span', undefined, 'journey-v2-plot');
    plot.setAttribute('aria-hidden', 'true');
    [1, 0, -1].forEach(value => plot.append(sentimentTick(value, 'journey-v2-mini-tick')));
    if (plotted(metric)) {
      const point = node('span', undefined, 'journey-v2-point');
      point.dataset.tone = metric.value < 0 ? 'negative' : metric.value > 0 ? 'positive' : 'neutral';
      point.style.top = `${plotY(metric.value)}%`;
      plot.append(point);
    }
    const caption = node('span', undefined, 'journey-v2-sentiment-caption');
    const sample = node('small', `n = ${countText(metric.coverage.validCount)}${metric.coverage.missingCount ? ` · ${countText(metric.coverage.missingCount)} missing` : ''}`);
    if (plotted(metric)) caption.append(node('strong', indexText(metric.value)), sample);
    else if (available) caption.append(node('strong', 'Limited evidence'),
      node('small', `Unplotted index ${indexText(metric.value)}`), sample,
      node('small', metric.displayQualification.reasons.map(({ rule, required }) =>
        rule === 'validSentimentObservations' ? `${required} valid observations required` : `${required} distinct journeys required`).join(' · ')));
    else caption.append(node('strong', 'Unavailable'), sample);
    caption.setAttribute('aria-label', [...caption.children].map(item => item.textContent).join(', '));
    const control = evidence.control(`${stage.referenceStage.name} stage sentiment`, metric, [
      mobileLabel('Stage Sentiment'), plot, caption,
    ], 'journey-v2-sentiment-cell');
    control.dataset.plotStatus = plotted(metric) ? 'plotted' : available ? 'limited' : 'unavailable';
    return control;
  }

  function mobileLabel(label) {
    const heading = node('span', label, 'journey-v2-mobile-label');
    heading.setAttribute('aria-hidden', 'true');
    return heading;
  }

  function effortCell(stage, evidence) {
    const { effort, highEffortShare: high } = stage;
    const bar = node('span', undefined, 'journey-v2-effort-bar');
    bar.setAttribute('aria-hidden', 'true');
    const counts = node('span', undefined, 'journey-v2-effort-counts');
    if (high.availability === 'available') {
      for (const level of effortLevels) {
        const bucket = effort.buckets[level];
        const segment = node('span', undefined, `journey-v2-effort-segment journey-v2-tone-${level}`);
        segment.dataset.level = level;
        segment.style.flexGrow = String(bucket.share.value);
        bar.append(segment);
        counts.append(node('span', `${countText(bucket.count.value)} ${level}`), document.createTextNode(' '));
      }
    }
    const missing = effort.missing.value;
    return evidence.control(`${stage.referenceStage.name} high-effort share`, high, [
      mobileLabel('Member Effort'), bar, counts,
      node('strong', high.availability === 'available' ? `${valueText(high)} high` : 'Unavailable'),
      node('small', ratioText(high, 'classified interactions')),
      ...(missing ? [node('small', `${countText(missing)} missing`, 'journey-v2-effort-missing')] : []),
    ], 'journey-v2-effort-cell');
  }

  function expressedEmotions(stage, evidence) {
    const emotion = stage.expressions.expressions.emotion;
    if (!emotion.groups.length) return undefined;
    const group = node('div', undefined, 'journey-v2-expressions');
    const container = emotion.groups.length > 2 ? node('details', undefined, 'journey-v2-emotion-list') : group;
    if (container !== group) {
      container.append(node('summary', `${countText(emotion.groups.length)} expressed emotions`));
      group.append(container);
    }
    for (const { label, count } of emotion.groups) {
      const passages = emotion.statements.filter(item => item.summary === label).flatMap(item => item.evidenceRefs);
      container.append(evidence.control(`${stage.referenceStage.name} expressed emotion`, count,
        [node('span', label)], 'journey-v2-emotion', passages));
    }
    return group;
  }

  const dimensionLabels = {
    objectiveCompletion: 'Objective achievement', issueResolution: 'Issue resolution', closureState: 'Closure',
    exitDisposition: 'Exit disposition', workaroundUse: 'Workaround use',
  };
  const outcomeLabels = {
    achieved: 'Achieved', partiallyAchieved: 'Partially achieved', notAchieved: 'Not achieved',
    resolved: 'Resolved', unresolved: 'Unresolved', closed: 'Closed', open: 'Open',
    completed: 'Completed', abandoned: 'Abandoned', endedUnresolved: 'Ended unresolved', referredOut: 'Referred out', other: 'Other',
    used: 'Used', notUsed: 'Not used',
    unknown: 'Explicitly unknown', unrecorded: 'Unrecorded', unavailableAtCutoff: 'Unavailable at cutoff', conflicting: 'Conflicting',
  };
  const outcomeTones = { achieved: 'favorable', resolved: 'favorable', partiallyAchieved: 'partial', notAchieved: 'adverse', unresolved: 'adverse' };

  function leadingFriction(journey, evidence, inspectStage) {
    const section = node('section', undefined, 'journey-v2-executive-section journey-v2-friction');
    section.append(node('h5', 'Leading Observed Friction'));
    const grid = node('div', undefined, 'journey-v2-executive-grid');
    const stages = new Map(journey.stages.map(stage => [stage.referenceStage.stageId, stage]));
    for (const [key, heading, name, highEffort] of [
      ['highEffortCount', 'High-effort concentration', 'high effort', true],
      ['negativeSentimentCount', 'Negative sentiment concentration', 'negative sentiment', false],
    ]) {
      const panel = node('section', undefined, 'journey-v2-friction-panel');
      panel.dataset.ranking = key;
      panel.append(node('h6', heading));
      const leaders = journey.frictionRankings[key].filter(row => row.rank === 1);
      if (!leaders.length) panel.append(node('p', 'Unavailable · No classified reference-stage interactions.', 'journey-v2-note'));
      else if (leaders[0].metric.value === 0) panel.append(node('p', `No ${name} observations at a reference stage.`, 'journey-v2-note'));
      else {
        if (leaders.length > 1) panel.append(node('p', 'Tie for highest recorded count', 'journey-v2-note'));
        for (const { stageId, metric } of leaders) {
          const stage = stages.get(stageId);
          const stageName = stage.referenceStage.name;
          const share = highEffort ? stage.highEffortShare : stage.sentiment.buckets.negative.share;
          const row = node('div', undefined, 'journey-v2-friction-leader');
          row.dataset.stageId = stageId;
          row.append(node('strong', stageName), evidence.control(`${stageName} ${name} share`, share, [
            node('strong', valueText(share)), node('span', ` ${name} · ${ratioText(share, 'classified interactions')}`),
          ], 'journey-v2-executive-value journey-v2-friction-share'));
          if (highEffort) {
            const concentration = stage.highEffortConcentration;
            row.append(evidence.control(`${stageName} share of journey high effort`, concentration, [
              node('span', `Contains ${ratioText(concentration, 'high-effort interactions in this journey')}`),
            ], 'journey-v2-executive-value'));
          } else {
            const distinct = metric.membership.numerator.episodeIds.length;
            row.append(evidence.control(`${stageName} distinct journeys with negative sentiment`, metric, [
              node('span', `Observations from ${countText(distinct)} distinct ${distinct === 1 ? 'journey' : 'journeys'}`),
            ], 'journey-v2-executive-value'));
          }
          const inspect = button('Inspect stage', () => inspectStage(stageId, inspect));
          evidence.bind(inspect);
          inspect.setAttribute('aria-label', `Inspect stage ${stageName}`);
          row.append(inspect);
          panel.append(row);
        }
      }
      grid.append(panel);
    }
    section.append(grid);
    return section;
  }

  // Full-cohort confirmation and known-outcome share answer different questions.
  function outcomeCoverage(dimension, knownValue, episodes) {
    const total=episodes.value, known=dimension.knownCount.value, confirmed=dimension.buckets[knownValue].count;
    return {total,known,confirmed,notKnown:total-known,share:dimension.buckets[knownValue].share};
  }
  function outcomePanel(title, dimension, knownValue, episodes, evidence) {
    const panel = node('section', undefined, 'journey-v2-outcome-panel');
    panel.dataset.outcome = knownValue;
    panel.append(node('h6', title));
    const coverage = outcomeCoverage(dimension, knownValue, episodes);
    const {confirmed,share,total,known,notKnown} = coverage;
    panel.append(evidence.control(`${title} confirmed count`, confirmed, [
      node('strong', `${valueText(confirmed)} of ${countText(total)}`), node('span','selected journeys confirmed'),
    ], 'journey-v2-outcome-share journey-v2-outcome-confirmed'));
    panel.append(evidence.control(`${title} known outcomes`, dimension.knownCount, [
      node('span', `${countText(known)} of ${countText(total)} outcomes known · ${countText(notKnown)} not known`),
    ], 'journey-v2-executive-value'));
    panel.append(evidence.control(`${title} known-outcome share`, share, [
      node('span', `Among known outcomes only: ${valueText(share)} (${ratioText(share, 'known outcomes')})`),
    ], 'journey-v2-executive-value'));
    panel.append(evidence.control(`${title} distribution population`, episodes, [
      node('span', `View all ${valueText(episodes)} selected journeys`),
    ], 'journey-v2-executive-value'));

    const rows = [...Object.entries(dimension.buckets).map(([key, item]) => [key, item.count]),
      ...Object.entries(dimension.availability)];
    const bar = node('div', undefined, 'journey-v2-outcome-bar');
    bar.setAttribute('aria-hidden', 'true');
    const list = node('ul', undefined, 'journey-v2-outcome-list');
    const zeros = node('ul', undefined, 'journey-v2-outcome-list');
    for (const [key, metric] of rows) {
      const tone = outcomeTones[key] ?? (key === 'unrecorded' ? 'unrecorded' : 'unknown');
      if (metric.availability === 'available' && metric.value > 0) {
        const segment = node('span', undefined, `journey-v2-outcome-${tone}`);
        segment.dataset.bucket = key;
        segment.style.flexGrow = String(metric.value);
        bar.append(segment);
      }
      const item = node('li');
      item.append(evidence.control(`${title} · ${outcomeLabels[key]}`, metric, [
        node('span', undefined, `journey-v2-outcome-key journey-v2-outcome-${tone}`),
        node('span', outcomeLabels[key]), node('strong', valueText(metric)),
      ], 'journey-v2-outcome-item'));
      (metric.availability === 'available' && metric.value === 0 ? zeros : list).append(item);
    }
    panel.append(bar, list);
    if (zeros.childElementCount) {
      const disclosure = node('details', undefined, 'journey-v2-outcome-zeros');
      disclosure.append(node('summary', 'Zero-count categories'), zeros);
      panel.append(disclosure);
    }
    return panel;
  }

  const intersectionLabels = {
    objectiveAchievedIssueUnresolved: 'Objective achieved while the issue remained unresolved',
    objectiveAchievedWorkaroundUsed: 'Objective achieved and workaround used',
    workaroundUsedIssueUnresolved: 'Workaround used and issue unresolved',
    issueResolvedObjectiveNotAchieved: 'Issue resolved and objective not achieved',
    issueResolvedObjectivePartiallyAchieved: 'Issue resolved and objective partially achieved',
    issueResolvedClosureOpen: 'Issue resolved and journey open',
    objectiveNotAchievedAbandoned: 'Objective not achieved and journey abandoned',
  };

  function journeyOutcomes(journey, evidence) {
    const section = node('section', undefined, 'journey-v2-executive-section journey-v2-outcomes');
    section.append(node('h5', 'Journey Outcomes'), node('p','Confirmed counts use the entire selected cohort. The known-only shares exclude unrecorded, unknown, conflicting and unavailable-at-cutoff outcomes; missing evidence does not establish failure or success.','journey-v2-note'));
    const { objectiveCompletion, issueResolution, closureState, exitDisposition, workaroundUse } = journey.outcomes;
    const grid = node('div', undefined, 'journey-v2-executive-grid');
    grid.append(outcomePanel('Objective Achievement', objectiveCompletion, 'achieved', journey.population.episodes, evidence),
      outcomePanel('Issue Resolution', issueResolution, 'resolved', journey.population.episodes, evidence));
    section.append(grid);
    const notable = journey.outcomeIntersections.objectiveAchievedIssueUnresolved;
    if (notable.availability === 'available' && notable.value > 0) {
      section.append(evidence.control(intersectionLabels.objectiveAchievedIssueUnresolved, notable, [
        node('strong', `${valueText(notable)} ${notable.value === 1 ? 'journey' : 'journeys'}`),
        node('span', intersectionLabels.objectiveAchievedIssueUnresolved),
      ], 'journey-v2-outcome-highlight'));
    }
    const additional = node('details', undefined, 'journey-v2-outcome-detail');
    const context = node('div', undefined, 'journey-v2-outcome-context');
    for (const [title, dimension, labels] of [
      ['Journey closure', closureState, { open: 'Open at journey observation cutoff' }],
      ['Exit disposition', exitDisposition, { abandoned: 'Recorded abandonment' }],
      ['Workaround use', workaroundUse, { used: 'Recorded workaround use' }],
    ]) {
      const group = node('section');
      const list = node('ul', undefined, 'journey-v2-outcome-list');
      const rows = [...Object.entries(dimension.buckets).map(([key, bucket]) => [key, bucket.count]),
        ...Object.entries(dimension.availability)];
      if (dimension === closureState) rows.push(['openThrough', closureState.openThroughReportingCutoff]);
      for (const [key, metric] of rows) {
        const label = labels[key] ?? outcomeLabels[key] ?? 'Observed open through reporting cutoff';
        const item = node('li');
        item.append(evidence.control(`${title} · ${label}`, metric, [
          node('span', label), node('strong', valueText(metric)),
        ], 'journey-v2-outcome-item'));
        list.append(item);
      }
      group.append(node('h6', title), list);
      context.append(group);
    }
    const intersections = node('ul', undefined, 'journey-v2-outcome-list journey-v2-outcome-intersections');
    for (const [key, metric] of Object.entries(journey.outcomeIntersections)) {
      if (key === 'objectiveAchievedIssueUnresolved') continue;
      const item = node('li');
      item.append(evidence.control(intersectionLabels[key], metric, [
        node('span', intersectionLabels[key]), node('strong', valueText(metric)),
      ], 'journey-v2-outcome-item'));
      intersections.append(item);
    }
    additional.append(node('summary', 'More journey outcomes'), context,
      node('h6', 'Additional outcome intersections'), intersections);
    section.append(additional);
    return section;
  }


  function detailContent(journey, observed, evidence, id) {
    const stages = journey.stages.map(metric => {
      const { stageId, name } = metric.referenceStage;
      const rows = observed.episodes.flatMap(episode => episode.interactions.filter(row => row.stageId === stageId));
      return { name, metric, rows };
    });

    function metricLink(stage, label, metric, display = valueText(metric)) {
      const content = node('span');
      const percentageLead = display.match(/^([\d.]+%)(.*)$/);
      if (percentageLead) content.append(node('strong', percentageLead[1]), percentageLead[2]);
      else content.textContent = display;
      return evidence.control(`${stage.name} · ${label}`, metric, [content],
        'journey-v2-link journey-v2-matrix-link journey-v2-matrix-metric');
    }

    function sourceLinks(context, entries, { describe = text => text, previewLimit = 1, unit = 'observations' } = {}) {
      if (!entries.length) return node('span', 'Not recorded', 'journey-v2-matrix-empty');
      const byText = new Map();
      for (const entry of entries) {
        if (!byText.has(entry.text)) byText.set(entry.text, []);
        byText.get(entry.text).push(entry);
      }
      const preview = node('ul', undefined, 'journey-v2-matrix-sources');
      const remaining = node('ul', undefined, 'journey-v2-matrix-sources');
      for (const [text, members] of byText) {
        const ids = [...new Set(members.flatMap(entry => entry.ids))];
        const refs = members.flatMap(entry => entry.refs);
        const description = describe(text, ids.length);
        const item = node('li');
        item.append(evidence.sources(context, description, ids, refs));
        if (ids.length > 1 && description === text) item.append(node('small', `${countText(ids.length)} ${unit}`));
        (preview.childElementCount < previewLimit ? preview : remaining).append(item);
      }
      if (!remaining.childElementCount) return preview;
      const details = node('details', undefined, 'journey-v2-matrix-list');
      const count = remaining.childElementCount;
      const toggle = node('summary', `Show ${countText(count)} more ${count === 1 ? 'finding' : 'findings'}`);
      details.append(toggle, remaining);
      details.addEventListener('toggle', () => {
        toggle.textContent = details.open ? 'Show fewer findings' : `Show ${countText(count)} more ${count === 1 ? 'finding' : 'findings'}`;
        if (!details.open && details.contains(evidence.activeTrigger())) evidence.close();
      });
      const findings = node('div');
      findings.append(preview, details);
      return findings;
    }

    function journeyContext(key, label, metric, claims) {
      const section = node('section', undefined, 'journey-v2-qualitative-context');
      section.dataset.qualitativeContext = key;
      const entries = observed.episodes.flatMap(episode => claims(episode).map(claim => ({
        text: claim.summary, ids: [episode.episodeId], refs: claim.evidenceRefs,
      })));
      const empty = key === 'expectations' && !entries.length;
      section.append(node('h5', label), evidence.control(label, metric, [node('span', empty
        ? 'No journey-level expectations recorded in this period.'
        : `${ratioText(metric, 'member journeys')} with recorded ${key}`)]));
      if (!empty) section.append(sourceLinks(label, entries, { previewLimit: 2, unit: 'journeys with this finding' }));
      return section;
    }

    const overview = node('div', undefined, 'journey-v2-qualitative-overview');
    overview.append(
      journeyContext('objectives', 'Member Objectives', journey.memberExpressions.objectives.share, episode => episode.objective ? [episode.objective] : []),
      journeyContext('expectations', 'Journey-Level Expectations', journey.memberExpressions.episodeExpectations.share, episode => episode.expectations),
    );

    function interactionClaims(stage, field, label, display, options) {
      return sourceLinks(`${stage.name} · ${label}`, stage.rows.flatMap(row => {
        const claim = row[field];
        return claim ? [{ text: display(claim), ids: [row.interactionId], refs: claim.evidenceRefs }] : [];
      }), options);
    }

    function touchpoints(stage) {
      const groups = new Map();
      for (const row of stage.rows) {
        if (!row.touchpoint) continue;
        if (!groups.has(row.touchpoint)) groups.set(row.touchpoint, []);
        groups.get(row.touchpoint).push(row);
      }
      return sourceLinks(`${stage.name} · Recorded touchpoints`, [...groups].map(([label, rows]) => ({
        text: label, ids: rows.map(row => row.interactionId), refs: rows.flatMap(row => row.evidenceRefs),
      })), { describe: (label, count) => `${label} · ${countText(count)}`, previewLimit: 2 });
    }

    function distribution(stage, field) {
      const data = stage.metric[field];
      const contents = node('div');
      for (const [key, { count }] of Object.entries(data.buckets)) {
        const label = key[0].toUpperCase() + key.slice(1);
        const control = metricLink(stage, `${field} · ${label}`, count, `${label} · ${valueText(count)}`);
        if (field !== 'priority') {
          control.prepend(node('span', undefined, `journey-v2-outcome-key journey-v2-tone-${key}`));
          control.dataset.tone = key;
        }
        contents.append(control);
      }
      contents.append(metricLink(stage, `classified ${field}`, data.valid, `${valueText(data.valid)} classified`));
      return contents;
    }

    const contextRows = [
      ['reference', 'Reference-stage description', stage => node('span', stage.metric.referenceStage.description)],
      ['observations', 'Recorded interactions', stage => metricLink(stage, 'recorded interactions', stage.metric.sentiment.total)],
      ['reach', 'Recorded stage reach', stage => metricLink(stage, 'recorded stage reach', stage.metric.recordedReach,
        `${ratioText(stage.metric.recordedReach, 'journeys')} · ${valueText(stage.metric.recordedReach)}`)],
    ];
    const expressions = [
      ['thought', 'Member thoughts'], ['concern', 'Member concerns'], ['expectation', 'Member expectations · stage'], ['emotion', 'Expressed emotions'],
    ];
    const experienceRows = [
      ['action', 'Observed member actions', stage => interactionClaims(stage, 'memberAction', 'observed member action', claim => claim.summary),
        stage => stage.rows.some(row => row.memberAction)],
      ['touchpoint', 'Recorded touchpoints', touchpoints],
      ...expressions.map(([kind, label]) => [
        kind, label, stage => sourceLinks(`${stage.name} · ${label}`, stage.metric.expressions.expressions[kind].statements.map(statement => ({
          text: statement.summary, ids: [statement.interactionId], refs: statement.evidenceRefs,
        }))),
        stage => stage.metric.expressions.expressions[kind].statements.length > 0,
      ]),
    ];

    const measureRows = [
      ['sentiment', 'Sentiment distribution', stage => distribution(stage, 'sentiment')],
      ['sentimentIndex', 'Stage sentiment index', stage => {
        const metric = stage.metric.sentimentIndex;
        const score = metric.availability === 'available' ? indexText(metric.value) : 'Unavailable';
        const limited = metric.availability === 'available' && !plotted(metric);
        return metricLink(stage, 'stage sentiment index', metric,
          `${score} · n = ${countText(metric.coverage.validCount)}${limited ? ' · Limited evidence, not plotted' : ''}`);
      }],
      ['effort', 'Effort distribution', stage => distribution(stage, 'effort')],
      ['highEffort', 'High-effort share', stage => metricLink(stage, 'high-effort share', stage.metric.highEffortShare,
        `${valueText(stage.metric.highEffortShare)} · ${ratioText(stage.metric.highEffortShare, 'classified')}`)],
      ['priority', 'Priority distribution', stage => distribution(stage, 'priority')],
      ['highPriority', 'High-priority share', stage => metricLink(stage, 'high-priority share', stage.metric.highPriorityShare,
        `${valueText(stage.metric.highPriorityShare)} · ${ratioText(stage.metric.highPriorityShare, 'classified')}`)],
      ['missing', 'Missing classifications', stage => {
        const contents = node('div');
        for (const field of ['sentiment', 'effort', 'priority']) {
          const metric = stage.metric[field].missing;
          contents.append(metricLink(stage, `missing ${field}`, metric, `${field[0].toUpperCase() + field.slice(1)} · ${valueText(metric)}`));
        }
        return contents;
      }],
    ];

    const countLeaders = key => new Set(journey.frictionRankings[key]
      .filter(row => row.rank === 1 && row.metric.value > 0).map(row => row.stageId));
    const negativeLeaders = countLeaders('negativeSentimentCount');
    const effortLeaders = countLeaders('highEffortCount');
    const resultLabels = { succeeded: 'Succeeded', failed: 'Failed', partial: 'Partial result', pending: 'Pending', unknown: 'Unknown result' };
    const frictionRows = [
      ['friction', 'Observed high-effort concentration', stage => {
        const { highEffortShare, highEffortConcentration } = stage.metric;
        if (highEffortConcentration.availability === 'available') {
          return metricLink(stage, 'high-effort concentration', highEffortConcentration,
            ratioText(highEffortConcentration, 'journey high-effort interactions'));
        }
        const label = highEffortShare.availability === 'available' ? '0 high-effort observations · concentration unavailable'
          : 'Unavailable · no classified effort';
        return metricLink(stage, 'high-effort concentration', highEffortConcentration, label);
      }],
      ['negativeLeader', 'Negative sentiment observations', stage => {
        if (!stage.metric.sentiment.valid.value) return node('span', 'Unavailable · no classified sentiment', 'journey-v2-matrix-empty');
        const negative = stage.metric.sentiment.buckets.negative.count;
        const link = metricLink(stage, 'negative sentiment observations', negative, valueText(negative));
        if (!negativeLeaders.has(stage.metric.referenceStage.stageId)) return link;
        const result = node('div');
        result.append(link, node('small', negativeLeaders.size === 1 ? 'Highest count' : 'Tied for highest count', 'journey-v2-matrix-muted'));
        return result;
      }],
      ['interactionOutcome', 'Explicit interaction outcomes', stage => {
        const outcomes = interactionClaims(stage, 'interactionOutcome', 'explicit interaction outcome', claim => resultLabels[claim.value], {
          describe: (label, count) => `${label} · ${countText(count)} ${count === 1 ? 'interaction' : 'interactions'}`,
          previewLimit: Infinity,
        });
        const missing = stage.rows.filter(row => !row.interactionOutcome).length;
        if (missing === 0 || missing === stage.rows.length) return outcomes;
        const result = node('div');
        result.append(outcomes, node('small', `${countText(missing)} without a recorded outcome`, 'journey-v2-matrix-muted'));
        return result;
      }, stage => stage.rows.some(row => row.interactionOutcome)],
      ['completion', 'Explicit stage completion', stage => {
        const { completed, share } = stage.metric.completion;
        const contents = node('div');
        if (completed.value > 0) contents.append(metricLink(stage, 'explicit completion evidence', completed, `${valueText(completed)} evidenced`));
        if (share.availability === 'available') contents.append(metricLink(stage, 'stage completion rate', share,
          `${valueText(share)} · ${ratioText(share, 'known')}`));
        return contents.childElementCount ? contents : node('span', 'No eligible milestone', 'journey-v2-matrix-empty');
      }, stage => stage.metric.completion.completed.value > 0 || stage.metric.completion.share.availability === 'available'],
    ];

    const evidenceRows = [
      ['evidence', 'Exact stage observations', stage => metricLink(stage, 'exact stage observations', stage.metric.sentiment.total,
        `View ${valueText(stage.metric.sentiment.total)} recorded observations`)],
    ];
    function renderStage(target, index) {
      const stage = stages[index];
      const distributions = stageSummary(target, stage.metric, evidence, stages.length);
      const observations = node('div', undefined, 'journey-v2-stage-observations');
      for (const [key, label, populate, supported] of experienceRows) {
        if (key === 'touchpoint' ? !stage.rows.some(row => row.touchpoint) : supported && !supported(stage)) continue;
        const section = node('section');
        section.append(node('h6', label), populate(stage));
        observations.append(section);
      }
      if (observations.childElementCount) {
        target.append(node('h6', 'Observed member experience', 'journey-v2-stage-section-title'), observations);
      } else if (stage.rows.length) {
        target.append(node('p', 'No qualitative findings recorded for this stage in this period.', 'journey-v2-note'));
      }
      if (distributions) target.append(distributions);
      if (!stage.rows.length) return;

      const findings = node('div', undefined, 'journey-v2-stage-observations');
      for (const [key, label, populate, supported] of frictionRows) {
        const section = node('section');
        let content;
        if (key === 'interactionOutcome' && !supported(stage)) content = node('span', `${countText(stage.rows.length)} without a recorded outcome`);
        else if (key === 'completion' && !supported(stage)) content = node('span', 'Stage completion unavailable in this period.');
        else content = populate(stage);
        section.append(node('h6', label), content);
        if (key === 'friction' && effortLeaders.has(stage.metric.referenceStage.stageId)) {
          section.append(node('small', effortLeaders.size === 1 ? 'Highest high-effort count' : 'Tied for highest high-effort count',
            'journey-v2-matrix-muted'));
        }
        findings.append(section);
      }
      target.append(node('h6', 'Observed friction and outcomes', 'journey-v2-stage-section-title'), findings,
        evidenceRows[0][2](stage));
    }

    function renderMatrix(matrix) {
      const scroll = node('div', undefined, 'journey-v2-matrix-scroll');
      scroll.tabIndex = 0;
      scroll.setAttribute('role', 'region');
      scroll.setAttribute('aria-label', `${journey.name} detailed journey matrix`);
      const guidance = node('p', 'On narrow screens, scroll the matrix sideways to compare stages.', 'journey-v2-note journey-v2-matrix-guide');
      guidance.id = `${id}-matrix-guide`;
      scroll.setAttribute('aria-describedby', guidance.id);
      matrix.append(guidance, scroll);
      const table = node('table', undefined, 'journey-v2-matrix');
      const caption = node('caption');
      caption.append(node('span', 'Recorded observations by reference stage'));
      table.append(caption);
      const head = table.createTHead().insertRow();
      const dimensions = node('th', 'Analytical dimension');
      dimensions.scope = 'col';
      head.append(dimensions);
      for (const { metric } of stages) {
        const { stageId, name, referenceOrder } = metric.referenceStage;
        const heading = node('th');
        heading.scope = 'col';
        heading.dataset.stageId = stageId;
        heading.append(node('small', `Stage ${referenceOrder}`), node('strong', name));
        head.append(heading);
      }
      const omitted = [];
      function group(label, definitions) {
        const body = table.createTBody();
        const groupLabel = node('th');
        groupLabel.append(node('span', label));
        groupLabel.colSpan = stages.length + 1;
        groupLabel.scope = 'rowgroup';
        groupLabel.className = 'journey-v2-matrix-group';
        body.insertRow().append(groupLabel);
        for (const [key, label, populate, supported] of definitions) {
          if (supported && !stages.some(supported)) {
            omitted.push(label);
            continue;
          }
          const row = body.insertRow();
          row.dataset.dimension = key;
          const heading = node('th', label);
          heading.scope = 'row';
          row.append(heading);
          for (const stage of stages) {
            const cell = row.insertCell();
            cell.append(populate(stage));
          }
        }
      }
      group('Journey Context', contextRows);
      group('Member Experience', experienceRows);
      group('Experience Measures', measureRows);
      group('Friction and Outcomes', frictionRows);
      group('Supporting Evidence', evidenceRows);
      scroll.append(table);
      const anyCompletionRate = stages.some(stage => stage.metric.completion.share.availability === 'available');
      const anyMissingCompletionRate = stages.some(stage => stage.metric.completion.share.availability !== 'available');
      if (anyMissingCompletionRate) {
        matrix.append(node('p', anyCompletionRate
          ? 'Completion rates appear where every journey reaching the stage has explicit completion evidence.'
          : 'Stage completion rates are unavailable for this period. Reaching a later stage does not establish completion.', 'journey-v2-note journey-v2-matrix-note'));
      }
      const cutoff = observed.evidence.excluded;
      const coverage = node('details', undefined, 'journey-v2-matrix-list journey-v2-matrix-coverage');
      coverage.append(node('summary', 'Structured evidence coverage'),
        node('p', 'Not recorded means no eligible statement was available for that cell. It does not establish what the member thought or felt.'),
        node('p', 'Member objectives and journey-level expectations appear above the matrix. Stage findings follow record order.'));
      if (omitted.length) coverage.append(node('p', `No eligible structured evidence for ${omitted.map(label => label.toLowerCase()).join(', ')}.`));
      if (cutoff.claims.length || cutoff.interactions.length) coverage.append(node('p', 'Some observations or claims were unavailable at the reporting cutoff.'));
      matrix.append(coverage);
    }
    return { overview, renderStage, renderMatrix };
  }

  function detailedJourney(journey, content, evidence, id) {
    const disclosure = node('details', undefined, 'journey-v2-detailed');
    disclosure.id = `${id}-detailed`;
    const entry = node('summary', undefined, 'journey-v2-detail-entry');
    const entryCopy = node('span');
    entryCopy.append(node('strong', 'Detailed Journey Map'), node('span', 'Compare member experiences and evidence across stages.'),
      node('small', `${countText(journey.stages.length)} reference stages · ${valueText(journey.population.episodes)} member journeys · ${valueText(journey.population.interactions)} recorded interactions`));
    const entryAction = node('span', 'Explore Detailed Journey Map', 'journey-v2-detail-entry-action');
    const indicator = node('span', undefined, 'journey-v2-detail-indicator');
    indicator.setAttribute('aria-hidden', 'true');
    entryAction.append(indicator);
    entry.append(entryCopy, entryAction);
    const shortcut = button('Explore Detailed Journey Map', () => {
      disclosure.open = true;
      sync();
      reveal(entry);
    }, 'journey-v2-detail-shortcut');
    shortcut.setAttribute('aria-controls', disclosure.id);
    const matrix = node('div');
    const back = button('↑ Back to executive journey', () => {
      disclosure.open = false;
      sync();
      reveal(shortcut);
    }, 'journey-v2-link journey-v2-detail-back');

    function reveal(target) {
      target.focus({ preventScroll: true });
      target.scrollIntoView?.({
        block: 'center', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    }

    function sync() {
      if (disclosure.open && !matrix.firstChild) {
        const { overview, renderMatrix } = content();
        entry.after(overview);
        renderMatrix(matrix);
      }
      entryAction.firstChild.textContent = disclosure.open ? 'Collapse Detailed Journey Map' : 'Explore Detailed Journey Map';
      shortcut.setAttribute('aria-expanded', String(disclosure.open));
      if (!disclosure.open && disclosure.contains(evidence.activeTrigger())) evidence.close();
    }

    disclosure.append(entry, matrix, back);
    disclosure.addEventListener('toggle', sync);
    sync();
    return { disclosure, shortcut };
  }

  const noOpportunity = 'Additional evidence is needed to identify a supported improvement opportunity.';
  const elapsedMinutes = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

  function impactSummary(title, description) {
    const summary = node('summary', undefined, 'journey-v2-impact-summary');
    const copy = node('span');
    copy.append(node('strong', title), node('span', description, 'journey-v2-impact-description'));
    const chevron = node('span', undefined, 'journey-v2-impact-chevron');
    chevron.setAttribute('aria-hidden', 'true');
    summary.append(copy, chevron);
    return summary;
  }

  function operationalImplications(journey, evidence) {
    const { assistance, attempts, channelChanges, handoffs, timeToResolution } = journey;
    const { median } = timeToResolution;
    const selected = journey.population.episodes.value;
    const { timedResolvedEpisodeCount, knownResolvedEpisodeCount } = median.coverage;
    const disclosure = node('details', undefined, 'journey-v2-operations');
    const primary = node('div', undefined, 'journey-v2-operations-grid');
    const secondary = node('div', undefined, 'journey-v2-operations-grid journey-v2-operations-secondary');

    function captureText(metric, label) {
      return `${countText(metric.coverage.capture.complete.count)} of ${countText(selected)} journeys with complete ${label} coverage`;
    }
    function measure(label, metric, note, value = valueText(metric)) {
      const reason = {
        unsupported: 'This measure does not apply to this journey.',
        insufficientCapture: 'Recorded coverage is insufficient.',
        emptyPopulation: 'No eligible records for this measure.',
        zeroDenominator: 'No eligible records for this measure.',
        missingTimestamps: 'Usable start or resolution times were missing.',
      }[metric.unavailabilityReason];
      const content = [node('span', label), node('strong', value, 'journey-v2-operation-value')];
      if (note) content.push(node('small', note));
      if (reason) content.push(node('small', reason));
      return evidence.control(label, metric, content, 'journey-v2-link journey-v2-operation');
    }

    primary.append(
      measure('Journeys with recorded assistance', assistance.assistedEpisodes, captureText(assistance.assistedEpisodes, 'contact')),
      measure('Distinct assisted contacts', assistance.distinctContacts),
      measure('Recorded repeat attempts', attempts.repeated,
        attempts.repeated.unavailabilityReason === 'unsupported' ? undefined : captureText(attempts.repeated, 'attempt')),
      measure('Additional assisted contacts', assistance.additionalContacts, 'Beyond the first recorded contact in each journey'),
      measure('Recorded channel changes', channelChanges.count, channelChanges.count.coverage.knownAdjacentPairs
        ? ratioText(channelChanges.count, 'eligible adjacent interaction pairs') : 'No eligible adjacent interaction pairs'),
      measure('Median elapsed resolution time', median,
        `${countText(timedResolvedEpisodeCount)} of ${countText(knownResolvedEpisodeCount)} resolved journeys had usable timestamps`,
        median.availability === 'available' ? `${elapsedMinutes.format(median.value / 60_000)} min` : valueText(median)),
    );
    secondary.append(
      measure('Assisted interactions', assistance.assistedInteractions),
      measure('Recorded attempts', attempts.recorded),
      measure('Explicit same-channel handoffs', handoffs.sameChannel, captureText(handoffs.sameChannel, 'handoff')),
      measure('Explicit cross-channel handoffs', handoffs.crossChannel),
      measure('Journeys with recorded resolution', timeToResolution.knownResolvedEpisodes),
    );
    disclosure.append(impactSummary('Member Service Impact', 'Explore member contacts, repeat attempts and service resolution.'),
      node('p', 'Counts reflect recorded activity. Elapsed time uses the recorded journey start and supported resolution.', 'journey-v2-note'),
      primary, secondary);
    return disclosure;
  }

  const scenarioContactFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const scenarioCurrencyFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

  function financialScenario(journeyId) {
    const disclosure = node('details', undefined, 'journey-v2-scenario');
    const fields = node('div', undefined, 'journey-v2-scenario-grid');
    const status = node('p', undefined, 'journey-v2-note journey-v2-scenario-status');
    status.setAttribute('role', 'status');
    const resultsList = node('dl', undefined, 'journey-v2-scenario-grid journey-v2-scenario-results');
    const outputs = [
      ['monthlyContacts', 'Monthly potentially avoided contacts', scenarioContactFormat],
      ['annualContacts', 'Annual potentially avoided contacts', scenarioContactFormat],
      ['monthlyGross', 'Monthly potential gross cost avoidance', scenarioCurrencyFormat],
      ['annualGross', 'Annual potential gross cost avoidance', scenarioCurrencyFormat],
    ].map(([key, label, format]) => {
      const item = node('div');
      const value = node('dd');
      item.append(node('dt', label), value);
      resultsList.append(item);
      return { key, value, format };
    });

    const controls = Object.entries(scenarioFields).map(([key, labelText]) => {
      const field = node('div');
      const id = `preview-${journeyId}-scenario-${key}`;
      const label = node('label', labelText);
      label.htmlFor = id;
      const input = node('input');
      input.id = id;
      input.type = 'text';
      input.inputMode = 'decimal';
      input.autocomplete = 'off';
      input.required = true;
      const error = node('small', undefined, 'journey-v2-scenario-error');
      error.id = `${id}-error`;
      input.setAttribute('aria-describedby', error.id);
      field.append(label, input, error);
      fields.append(field);
      input.addEventListener('input', update);
      return { key, input, error };
    });

    const reset = button('Reset scenario', () => {
      for (const { input } of controls) input.value = '';
      update();
      controls[0].input.focus();
    }, 'journey-v2-link journey-v2-scenario-reset');

    function snapshot() {
      const assumptions = Object.fromEntries(controls.map(({ key, input }) => [key, input.value.trim()]));
      const { errors, results } = calculateFinancialScenario(assumptions);
      return { errors, results, assumptions };
    }

    function update() {
      const { errors, results } = snapshot();
      for (const { key, input, error } of controls) {
        const message = input.value.trim() ? errors[key] : undefined;
        error.textContent = message ?? '';
        input.setAttribute('aria-invalid', String(Boolean(message)));
      }
      reset.disabled = controls.every(({ input }) => input.value === '');
      resultsList.hidden = !results;
      for (const { key, value, format } of outputs) {
        const amount = results?.[key];
        value.textContent = amount === undefined ? '' : amount > 0 && amount < 0.005 ? `<${format.format(0.01)}` : format.format(amount);
      }
      status.textContent = errors.calculation ?? (results
        ? `Hypothetical results · ${outputs.map(({ value }) => `${value.previousElementSibling.textContent} ${value.textContent}`).join(' · ')}`
        : 'Enter three valid assumptions to see hypothetical results.');
      status.classList.toggle('journey-v2-scenario-announcement', Boolean(results));
    }

    disclosure.append(impactSummary('Financial Impact Scenario', 'Explore potential cost avoidance using your own assumptions.'),
      node('p', 'Hypothetical scenario using your assumptions. Enter the institution’s verified monthly volume of eligible assisted contacts; do not extrapolate the selected journey sample into a monthly estimate.',
        'journey-v2-note'), fields, reset, status, resultsList,
      node('p', 'Gross cost avoidance is hypothetical. Realized savings may differ, and implementation costs are excluded. Annual estimates assume constant monthly contact volume, cost per contact and reduction. Proposed improvements do not guarantee the entered reduction.',
        'journey-v2-note'));
    update();
    return { disclosure, snapshot };
  }

  function improvementOpportunities(qualified, journey, evidence, scenario) {
    const section = node('section', undefined, 'journey-v2-executive-section journey-v2-opportunities');
    section.append(node('h5', 'Improvement Opportunities'));
    if (!qualified.length) {
      section.append(node('p', noOpportunity, 'journey-v2-note'), operationalImplications(journey, evidence), scenario);
      return section;
    }

    function present(opportunity) {
      const { recommendation, potentialContributingFactor, evidenceStrength, evidenceScope } = opportunity;
      const { supportingJourneyCount, supportingObservationCount } = evidenceStrength;
      const count = (value, unit) => `${countText(value)} supporting ${unit}${value === 1 ? '' : 's'}`;
      const support = `${count(supportingJourneyCount, 'journey')} · ${count(supportingObservationCount, 'observation')}`;
      const qualification = evidenceScope === 'recurring'
        ? 'Recurring evidence supports a hypothesis' : 'Limited evidence from one member journey';
      const qualificationText = `${qualification} · Root cause requires validation.`;
      const item = node('div', undefined, 'journey-v2-opportunity');
      item.dataset.opportunityId = opportunity.id;
      // The engine exposes a stable opportunity ID and intervention, but no separate title.
      const topic = opportunity.id.split('.').at(-1).replaceAll('-', ' ');
      const action = recommendation.proposedImprovement.split(' ')[0];
      item.append(node('p', 'Proposed improvement', 'journey-v2-opportunity-label'),
        node('h6', `${action} ${topic}`, 'journey-v2-opportunity-title'),
        node('p', recommendation.proposedImprovement, 'journey-v2-opportunity-intervention'));
      const quote = opportunity.observations[0].sources[0];
      const quotation = node('figure', undefined, 'journey-v2-opportunity-source');
      quotation.append(node('blockquote', `“${quote.quote}”`),
        node('figcaption', quote.diagnosticStatus ? `${quote.sourceLabel} · ${displayLabel(quote.diagnosticStatus)}` : quote.sourceLabel));
      const metadata = node('dl', undefined, 'journey-v2-opportunity-metadata');
      const evidenceCounts = node('div');
      evidenceCounts.append(node('dt', 'Supporting evidence'), node('dd', support));
      const owner = node('div');
      owner.append(node('dt', 'Suggested owner'), node('dd', recommendation.suggestedBusinessOwner));
      metadata.append(evidenceCounts, owner);
      item.append(quotation, metadata, node('p', qualificationText, 'journey-v2-note'));
      const measures = recommendation.suggestedSuccessMeasures.map(row=>row.label);
      if(measures.length) item.append(node('p', 'Measures to validate: '+measures.join(' · '), 'journey-v2-note journey-v2-success-preview'));

      const actions = node('div', undefined, 'journey-v2-opportunity-actions');
      const details = node('details', undefined, 'journey-v2-opportunity-details');
      details.append(node('summary', 'Recommendation Details'));
      details.append(node('h6', 'Potential contributing factor'), node('p', potentialContributingFactor.statement));
      if (opportunity.limitation) details.append(node('p', opportunity.limitation, 'journey-v2-note'));
      details.append(node('h6', 'Suggested stakeholders'), node('p', recommendation.suggestedStakeholders.join(', ')));
      for (const [label, items] of [
        ['Suggested validation', recommendation.suggestedValidationActivities],
        ['Suggested success measures', recommendation.suggestedSuccessMeasures.map(row => row.label)],
      ]) {
        const list = node('ul');
        list.append(...items.map(item => node('li', item)));
        details.append(node('h6', label), list);
      }
      actions.append(evidence.opportunitySources(opportunity, `${support}. ${qualificationText}`), details);
      item.append(actions);
      return item;
    }

    section.append(present(qualified[0]));
    if (qualified.length > 1) {
      const additional = node('details', undefined, 'journey-v2-opportunity-details journey-v2-opportunities-more');
      additional.append(node('summary', 'View additional opportunities'),
        node('p', 'Ordered by supporting journeys, then observations.', 'journey-v2-note'),
        ...qualified.slice(1).map(present));
      section.append(additional);
    }
    section.append(operationalImplications(journey, evidence), scenario);
    return section;
  }

  function renderMap(journey, definition, stageCoverage, periodLabel, lookup, assertions, observed, opportunities) {
    const article = node('article', undefined, 'journey-v2-map');
    article.dataset.journeyId = journey.journeyId;
    const id = `preview-${journey.journeyId}`;
    const title = node('h4', journey.name);
    title.id = `${id}-title`;
    article.setAttribute('aria-labelledby', title.id);
    const period = periodText(journey.population.episodes.period, periodLabel);
    const evidence = evidencePanel(`${id}-evidence`, lookup, { observed, metrics: journey, assertions, period });
    const header = node('header', undefined, 'journey-v2-header');
    const context = node('div', undefined, 'journey-v2-context');
    context.append(node('span', definition.classificationStatus === 'established' ? 'Established' : 'Emerging', 'journey-v2-classification'),
      node('span', definition.experienceDomain), node('span', period));
    let detailContentCache;
    const content = () => detailContentCache ??= detailContent(journey, observed, evidence, id);
    const detail = detailedJourney(journey, content, evidence, id);
    const stageFrames = new Map();
    function inspectStage(index, origin) {
      const reference = journey.stages[index].referenceStage;
      if (!stageFrames.has(index)) {
        const body = node('section', undefined, 'journey-v2-investigation');
        body.dataset.stageId = reference.stageId;
        content().renderStage(body, index);
        stageFrames.set(index, { kind: 'stage', label: reference.name, content: body });
      }
      stageControls.forEach((control, position) => control.setAttribute('aria-pressed', String(position === index)));
      evidence.open(stageFrames.get(index), origin);
    }
    const headingRow = node('div', undefined, 'journey-v2-heading-row');
    headingRow.append(title, detail.shortcut);
    header.append(headingRow, context, node('p', 'Explicit linked synthetic evidence · Feedback already included in the analysis total', 'journey-v2-note'));
    const measures = node('div', undefined, 'journey-v2-measures');
    measures.setAttribute('aria-label', 'Executive journey measures');
    const resolution = outcomeCoverage(journey.outcomes.issueResolution,'resolved',journey.population.episodes);
    for (const [label, metric, detail, tone, display] of [
      ['Member Journeys', journey.population.episodes, 'Linked synthetic journeys', ''],
      ['Interactions', journey.population.interactions, 'Recorded journey observations', ''],
      ['High Effort', journey.highEffortShare, ratioText(journey.highEffortShare, 'classified interactions'), ' journey-v2-effort-high'],
      ['Confirmed Issue Resolution', resolution.confirmed, `${countText(resolution.known)} of ${countText(resolution.total)} outcomes known · ${countText(resolution.notKnown)} not known. Known-only rate: ${valueText(resolution.share)}`, ' journey-v2-resolution-coverage', `${valueText(resolution.confirmed)} / ${countText(resolution.total)}`],
    ]) {
      measures.append(evidence.control(label, metric, [
        node('span', label, 'journey-v2-measure-label'), node('strong', display ?? valueText(metric)),
        node('small', detail),
      ], `journey-v2-measure${metric.availability === 'available' ? tone : ''}`));
    }

    const reference = node('section', undefined, 'journey-v2-reference');
    const referenceHeading = node('h5', 'Reference journey');
    referenceHeading.id = `${id}-reference`;
    reference.setAttribute('aria-labelledby', referenceHeading.id);
    const grid = node('div', undefined, 'journey-v2-journey-grid');
    grid.style.setProperty('--journey-columns', String(journey.stages.length));
    const emotional = node('div', undefined, 'journey-v2-emotional');
    const method = node('details', undefined, 'journey-v2-method');
    const { minValidLabelsPerStage, minDistinctEpisodesPerSentimentStage } = definition.qualification;
    method.append(node('summary', 'About this measure'),
      node('p', `The index is (positive − negative) ÷ valid sentiment observations. Positive, neutral, and negative classifications form the denominator. Missing classifications are reported separately. A point requires ${minValidLabelsPerStage} valid observations across ${minDistinctEpisodesPerSentimentStage} distinct journeys.`),
      node('p', 'Each point summarizes a stage. The faces mark sentiment polarity on the scale. Reference stages provide a framework for the journey. Actual paths can skip, repeat, or revisit stages. Expressed emotions are shown only when eligible member evidence explicitly supports them.'));
    emotional.append(node('h5', 'Feedback Sentiment Across Journey'), node('p', 'Stage Sentiment', 'journey-v2-note'));
    const methodology = node('div', undefined, 'journey-v2-methodology');
    methodology.append(
      node('p', 'Summarizes recorded observations. Individual experiences may differ.', 'journey-v2-note'), method);
    const axis = node('div', undefined, 'journey-v2-axis');
    axis.setAttribute('aria-hidden', 'true');
    [1, 0, -1].forEach(value => axis.append(sentimentTick(value, 'journey-v2-axis-tick')));
    const effortHeading = node('div', undefined, 'journey-v2-effort-heading');
    effortHeading.append(node('h5', 'Member Effort'));
    const legend = node('ul', undefined, 'journey-v2-effort-legend');
    effortLevels.forEach(level => {
      const item = node('li');
      item.append(node('span', undefined, `journey-v2-tone-${level}`), node('span', level[0].toUpperCase() + level.slice(1)));
      legend.append(item);
    });
    effortHeading.append(legend);

    const stages = node('ol', undefined, 'journey-v2-stages');
    stages.setAttribute('role', 'list');
    const stageControls = [];
    journey.stages.forEach((stage, index) => {
      const li = node('li', undefined, 'journey-v2-stage-column');
      li.dataset.stageId = stage.referenceStage.stageId;
      li.setAttribute('role', 'listitem');
      li.style.setProperty('--stage-column', String(index + 1));
      const reach = stage.recordedReach;
      const count = stage.sentiment.total;
      const control = button(undefined, () => inspectStage(index, control), 'journey-v2-stage');
      control.dataset.stageId = stage.referenceStage.stageId;
      control.setAttribute('aria-pressed', String(index === 0));
      evidence.bind(control);
      const stageTitle = node('span', undefined, 'journey-v2-stage-title');
      stageTitle.append(node('span', stage.referenceStage.referenceOrder, 'journey-v2-marker'),
        node('strong', stage.referenceStage.name, 'journey-v2-stage-name'));
      const stageReach = node('span', undefined, 'journey-v2-stage-coverage');
      stageReach.append(node('span', `${ratioText(reach, 'journeys')} · `, 'journey-v2-stage-population'),
        node('span', valueText(reach), 'journey-v2-stage-reach'),
        node('span', `${valueText(count)} recorded interactions`, 'journey-v2-stage-interactions'));
      control.append(stageTitle, stageReach);
      stageControls.push(control);
      li.append(control, sentimentCell(stage, evidence), effortCell(stage, evidence));
      const emotions = expressedEmotions(stage, evidence);
      if (emotions) li.append(emotions);
      stages.append(li);
    });
    const unclassified = journey.population.unclassifiedInteractions;
    const coverage = node('p', `Evidence coverage: ${countText(stageCoverage.knownCount)} stage-classified interactions`, 'journey-v2-coverage-note');
    if (unclassified.value > 0) coverage.append(document.createTextNode(' and '),
      evidence.control('Unclassified journey interactions', unclassified, [
        node('span', `${valueText(unclassified)} unclassified ${unclassified.value === 1 ? 'interaction' : 'interactions'}`),
      ], 'journey-v2-coverage-link'));
    if (journey.memberExpressions.expressions.emotion.count.value === 0) {
      method.after(node('p', 'No explicit emotional expressions recorded for the selected period.', 'journey-v2-note'));
    }
    grid.append(emotional, sentimentTrace(journey.stages), axis, effortHeading, stages, methodology);
    reference.append(referenceHeading, node('p', 'Reach counts journeys observed at each stage. Actual paths can skip or repeat stages. Select a stage to investigate.', 'journey-v2-note'), grid, coverage);
    const friction = leadingFriction(journey, evidence, (stageId, origin) => {
      inspectStage(journey.stages.findIndex(row => row.referenceStage.stageId === stageId), origin);
    });
    const scenario = financialScenario(journey.journeyId);
    reportSnapshots.set(article, () => ({
      journey, period, opportunity: opportunities[0], scenario: scenario.snapshot(),
    }));
    article.append(header, measures, reference, friction, journeyOutcomes(journey, evidence),
      improvementOpportunities(opportunities, journey, evidence, scenario.disclosure), detail.disclosure, evidence.panel);
    return article;
  }

  function prepare(range) {
    const period = range ? { startDate: range[0], endDate: range[1] } : null;
    const projection = window.FEEDBACK_JOURNEY_MODEL_V2.project(fixture, { period });
    const metrics = window.FEEDBACK_JOURNEY_METRICS_V2.measure(projection);
    const { opportunities } = window.FEEDBACK_JOURNEY_IMPROVEMENT_V2.evaluate(projection, metrics);
    const lookup = new Map(projection.evidenceRecords.filter(row => row.datasetNamespace === projection.datasetNamespace)
      .map(row => [row.recordId, row]));
    const byJourney = new Map(metrics.journeys.map(row => [row.journeyId, row]));
    const byExperience = new Map(projection.journeys.map(row => [
      row.definition.mainExperienceId, {
        definition: row.definition, observed: row, metrics: byJourney.get(row.definition.journeyId), stageCoverage: row.coverage.stageClassification,
        opportunities: opportunities.filter(item => item.journeyId === row.definition.journeyId),
        assertions: new Map(row.episodes.flatMap(episode => episode.outcomeAssertions.map(assertion => [
          assertion.assertionId, { ...assertion, episodeId: episode.episodeId },
        ]))),
      },
    ]));
    function eligibility(experienceId) {
      const journey = byExperience.get(experienceId);
      if (!journey) return { supported: false, reason: 'No linked journey data for this experience.' };
      const { mapQualification, counts } = journey.metrics;
      const supported = mapQualification.status === 'qualified';
      const reason = mapQualification.reasons.map(({ rule, actual, required }) => {
        const unit = rule === 'eligibleEpisodes' ? 'eligible journey' : 'observed reference stage';
        return `${actual} ${unit}${actual === 1 ? '' : 's'} of ${required} required`;
      }).join(' · ');
      return { supported, reason, counts };
    }

    function coverage(experienceId) {
      const scope = byExperience.get(experienceId);
      const journey = scope?.metrics;
      if (!journey?.counts.evidenceRecordCount) return undefined;
      const evidence = evidencePanel(`preview-coverage-${journey.journeyId}-${++coverageSequence}`, lookup,
        { ...scope, period: periodText(period, 'All dates') });
      const section = node('div', undefined, 'journey-v2-limited');
      section.append(evidence.control(`${journey.name} available journey evidence`, journey.population.evidenceRecords,
        [node('span', 'View available V2 evidence')]), evidence.panel);
      if (!scope.opportunities.length) section.append(node('p', noOpportunity, 'journey-v2-note'));
      if (journey.counts.interactionCount) section.append(operationalImplications(journey, evidence));
      return section;
    }

    return {
      eligibility,
      coverage,
      render(experienceIds, target, periodLabel) {
        const methodology = node('details', undefined, 'journey-v2-method');
        methodology.append(node('summary', 'What counts as a member journey?'),
          node('p', 'These fictional linked episodes use explicit authored sequence and exact comments from the main feedback dataset. A journey is counted separately; its feedback records are already included once in feedback totals. Dates have day resolution; elapsed time, member identity and linkage outside these episodes are unavailable.'));
        target.append(node('h3', 'Generated Journey Maps'), methodology);
        for (const experienceId of experienceIds) {
          const { definition, metrics: journey, stageCoverage, assertions, observed, opportunities } = byExperience.get(experienceId);
          target.append(renderMap(journey, definition, stageCoverage, periodLabel, lookup, assertions, observed, opportunities));
        }
      },
      limitedEvidence(candidateIds) {
        if (!projection.counts.interactionCount) return [node('p', noOpportunity, 'journey-v2-note')];
        const candidates = new Set(candidateIds);
        return [...byExperience].flatMap(([experienceId, journey]) => {
          const qualification = eligibility(experienceId);
          if (candidates.has(experienceId) || qualification.supported || !qualification.counts.evidenceRecordCount) return [];
          const details = node('details', undefined, 'journey-eligibility-detail journey-v2-orphan-coverage');
          details.append(node('summary', `${journey.definition.name} · limited V2 evidence`),
            node('p', qualification.reason, 'journey-v2-note'), coverage(experienceId));
          return [details];
        });
      },
    };
  }

  let coverageSequence = 0;
  const reportSnapshots = new WeakMap();
  function reportJourneys(target) {
    return target && !target.hidden
      ? [...target.children].map(article => reportSnapshots.get(article)?.()).filter(Boolean)
      : [];
  }
  return { isReady, load, prepare, reportJourneys, close: () => activeDrawer?.close() };
  };
})(globalThis);
