/* Authored synthetic cases. This fixture is intentionally absent from index.html. */
(() => {
  const datasetNamespace = 'journey.v2';
  const fixtureCutoffAt = '2026-09-30T23:59:59Z';
  const provenance = { kind: 'authoredSynthetic', fixtureVersion: '2026.3' };
  const web = 'Online Banking';
  const app = 'Mobile App';
  const phone = 'Contact Center / Phone';
  const pos = 'Card / Point of Sale';
  const chat = 'Chat';
  const comment = 'syntheticFeedback';
  const event = 'syntheticEvent';
  const diagnostic = 'syntheticDiagnostic';
  const achieved = 'achieved';
  const partial = 'partiallyAchieved';
  const missed = 'notAchieved';
  const resolved = 'resolved';
  const unresolved = 'unresolved';
  const completed = 'completed';
  const abandoned = 'abandoned';
  const used = 'used';
  const unknown = 'unknown';

  // Each row independently authors the stage, minutes from the case clock, and
  // evidence. Ratings are sentiment, effort, priority in that order.
  const step = (stage, minute, text, ratings = [], details = {}) => ({ stage, minute, text, ratings, ...details });
  const caseFile = (key, feedbackDate, clock, steps, outcomes = [], details = {}) =>
    ({ key, feedbackDate: `2026-${feedbackDate}`, clock: `2026-${clock}:00Z`, steps, outcomes, ...details });
  const terminal = (objectiveCompletion, issueResolution, exitDisposition, workaroundUse) =>
    ({ objectiveCompletion, issueResolution, closureState: 'closed', exitDisposition, workaroundUse });
  const open = (issueResolution, objectiveCompletion) =>
    ({ issueResolution, objectiveCompletion, closureState: 'open' });

  const groups = [
    {
      key: 'login-failure', name: 'Login Failure', domain: 'Account Access & Identity', status: 'established',
      channel: web, task: 'sign-in', capabilities: ['attempts', 'assistedContacts', 'handoffs', 'stageCompletion', 'resolutionTime'],
      stages: [
        ['Attempt Login', 'Submit credentials to start an online banking session.'],
        ['Authentication Fails', 'Review the rejected sign-in or access restriction.'],
        ['Retry / Troubleshoot', 'Try corrected credentials, another route, or a recovery step.'],
        ['Seek Assistance', 'Seek help with the rejected sign-in.'],
        ['Access Restored / Remains Blocked', 'Check whether access and the original banking task are available.', 'Successful access verification is explicitly recorded.'],
      ],
      cases: [
        caseFile('payment-check', '04-05', '04-04T18:20', [
          step(1, 0, 'I signed in to see whether my rent payment posted.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'Check whether the rent payment posted.' }),
          step(2, 1, 'The form rejected the username I get from autofill.', ['negative', 'low', 'low'], { result: 'failed' }),
          step(3, 3, 'I typed the current username instead and got into online banking.', ['positive', 'low', 'low'], { attempt: 2, action: 'Entered the current username manually.', result: 'succeeded' }),
          step(5, 5, 'I saw the rent debit and signed out. I was relieved to find it.', ['positive', 'low', 'low'], { milestone: true, result: 'succeeded', action: 'Check the rent debit and sign out.', expression: ['emotion', 'Relief', 'I was relieved to find it.'] }),
        ], [[4, terminal(achieved, resolved, completed, 'notUsed')]]),
        caseFile('statement-by-phone', '04-16', '04-16T16:06', [
          step(1, 0, 'I expected my saved login to work so I could get the March statement.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'Obtain the March statement.', expression: ['expectation', 'Saved credentials would work.', 'I expected my saved login to work'] }),
          step(2, 1, 'The browser returned me to the sign-in form with no explanation.', ['negative', 'medium', 'medium']),
          step(4, 13, 'I called and the phone agent verified me and sent a copy of the statement.', ['positive', 'medium', 'medium'], { channel: phone, contact: 1, action: 'Called for help with the statement.', result: 'succeeded' }),
          step(5, 19, 'I had the statement I needed, but the website still would not let me in. I ended the call.', ['neutral', 'medium', 'medium'], { channel: phone, contact: 1, action: 'End the call after receiving the statement.' }),
        ], [[4, terminal(achieved, unresolved, completed, used)]]),
        caseFile('early-exit', '04-22', '04-22T13:05', [
          step(1, 0, 'I wanted to change my mailing preference before work.', ['neutral', 'low', 'low'], { attempt: 1, objective: 'Change the mailing preference before work.' }),
          step(2, 1, 'The screen said my credentials were invalid.', ['negative', 'low', 'low']),
          step(3, 5, 'My second try got the same error.', ['negative', 'medium', 'low'], { attempt: 2, action: 'Retried sign-in.', result: 'failed' }),
          step(5, 8, 'I gave up and closed the page without changing the preference. I never got signed in that morning.', ['negative', 'low', 'low'], { action: 'Closed the page without changing the preference.', result: 'failed' }),
        ], [[4, terminal(missed, unresolved, abandoned)]]),
        caseFile('direct-call', '05-01', '05-01T15:23', [
          step(4, 0, 'I called from the error screen because my scheduled payment was due.', ['negative', 'low', 'high'], { channel: phone, contact: 1, objective: 'Make the scheduled payment.', action: 'Called support from the error screen.' }),
          step(4, 7, 'The agent cleared the restriction while I stayed on the phone.', ['neutral', 'medium', 'high'], { channel: phone, contact: 1 }),
          step(5, 10, 'I logged in and set up the payment before we hung up.', ['positive', 'medium', 'high'], { attempt: 1, action: 'Signed in and set up the payment.', result: 'succeeded' }),
        ], [[3, terminal(achieved, resolved, completed)]], { noStart: true, coverage: { path: 'partial', attempts: 'partial' } }),
        caseFile('browser-reset', '05-09', '05-08T22:11', [
          step(1, 0, 'I opened online banking to review a check image.', ['neutral', 'low', 'low'], { attempt: 1, objective: 'Review a check image.', action: 'Opened online banking.' }),
          step(2, 1, 'The sign-in request returned to a blank form.', ['negative', 'medium', 'low']),
          step(3, 9, 'I switched browsers and entered the same details by hand.', ['neutral', 'medium', 'low'], { attempt: 2, action: 'Switched browsers and entered the details manually.' }),
          step(5, 12, 'The second browser opened the account and I found the check image before signing out.', ['positive', 'medium', 'low'], { action: 'Found the check image and signed out.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed)]]),
        caseFile('repeat-rejection', '05-19', '05-19T17:32', [
          step(1, 0, 'I entered my normal credentials to check the deposit.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'Check whether the deposit arrived.', action: 'Enter the usual credentials.' }),
          step(2, 1, 'The account page never opened. It showed invalid sign-in.', ['negative', 'medium', 'medium']),
          step(3, 4, 'I checked the spelling and tried again.', ['neutral', 'medium', 'medium'], { attempt: 2, action: 'Check spelling and try again.' }),
          step(2, 5, 'The second attempt showed the rejection again.', ['negative', 'high', 'medium']),
          step(3, 8, 'I entered it a third time and was still blocked.', ['negative', 'high', 'medium'], { attempt: 3, action: 'Entered the credentials a third time.', result: 'failed' }),
          step(5, 9, 'I stopped for the day without seeing whether the deposit arrived.', ['negative', 'high', 'medium']),
        ], [[6, terminal(missed, unresolved, abandoned)]]),
        caseFile('mobile-fallback', '06-01', '05-31T23:49', [
          step(1, 0, 'I opened the website to check a pending transaction.', ['neutral', 'low', 'low'], { attempt: 1, objective: 'Check a pending transaction.', action: 'Opened the website.' }),
          step(2, 1, 'The website would not accept the password.', ['negative', 'low', 'low']),
          step(3, 5, 'The app accepted the same password and showed the transaction.', ['positive', 'medium', 'low'], { channel: app, attempt: 2, result: 'succeeded' }),
          step(5, 15, 'I signed out of the app after checking. I never got the website to work.', ['neutral', 'low', 'low'], { channel: app }),
        ], [[4, terminal(achieved, unresolved, completed, used)]]),
        caseFile('spelling-correction', '06-11', '06-11T14:26', [
          step(1, 0, 'I typed my username to see whether the paycheck arrived.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'Check whether the paycheck arrived.', action: 'Entered the username.' }),
          step(2, 1, 'I noticed my sign-in name had one letter missing after the error appeared.', ['negative', 'low', 'medium'], { expression: ['thought', 'Noticed a letter was missing from the sign-in name.', 'my sign-in name had one letter missing'] }),
          step(3, 2, 'The corrected name got me in. I saw the paycheck and signed out.', ['positive', 'low', 'medium'], { attempt: 2, result: 'succeeded' }),
        ], [[3, terminal(achieved, resolved, completed, 'notUsed')]]),
        caseFile('access-only', '06-20', '06-20T17:08', [
          step(1, 0, 'I needed to download the account history for an appointment.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'Download the account history.', action: 'Try to sign in before downloading the account history.' }),
          step(2, 2, 'The login page refused my passphrase.', ['negative', 'medium', 'medium']),
          step(4, 18, 'The agent stayed with me while I updated my login.', ['neutral', 'high', 'medium'], { channel: phone, contact: 1 }),
          step(5, 24, 'I could sign in again, but I still need to confirm whether the history will export. The case is open for follow-up.', ['neutral', 'high', 'medium'], { action: 'Signed in again.', expression: ['concern', 'Still needed to confirm whether the history would export.', 'I still need to confirm whether the history will export'] }),
        ], [[4, open(resolved)]]),
        caseFile('july-boundary', '07-02', '07-02T23:44', [
          step(1, 0, 'I was trying to update my contact number before traveling.', ['neutral', 'low', 'high'], { attempt: 1, objective: 'Update a contact number before traveling.' }),
          step(2, 2, 'The account returned an access error.', ['negative', 'medium', 'high']),
          step(4, 13, 'Support left the login case open for the digital team.', ['neutral', 'medium', 'high'], { channel: phone, contact: 1 }),
          step(5, 45, 'The next verification got me into the account. I changed the number and ended the follow-up.', ['positive', 'medium', 'high'], { attempt: 2, knownDelay: 720, action: 'Changed the contact number after verification.', result: 'succeeded' }),
        ], [[3, open(unresolved)], [4, terminal(achieved, resolved, completed)]]),
        caseFile('support-return', '07-07', '07-06T21:14', [
          step(2, 0, 'The screen rejected sign-in when I tried to check my balance.', ['negative', 'low', 'medium'], { attempt: 1, objective: 'Check the account balance.', result: 'failed' }),
          step(4, 15, 'I called and was asked to try again after the security check.', ['neutral', 'medium', 'medium'], { channel: phone, contact: 1, action: 'Called support.' }),
          step(3, 72, 'I tried once the check was done, but still got the same rejection.', ['negative', 'high', 'medium'], { attempt: 2, action: 'Retried after the security check.', result: 'failed' }),
          step(4, 85, 'I called back. A different agent opened a follow-up case, and access is still blocked.', ['negative', 'high', 'medium'], { channel: phone, contact: 2, action: 'Called support again.' }),
        ], [[4, open(unresolved)]], { noStart: true, coverage: { path: 'partial', attempts: 'partial' } }),
        caseFile('brief-block', '07-13', '07-13T19:05', [
          step(1, 0, 'I tried to look up a prior deposit before leaving work.', ['neutral', 'low', 'low'], { attempt: 1, objective: 'Look up a prior deposit before leaving work.', action: 'Tried to look up a prior deposit.' }),
          step(2, 1, 'The login spinner ended on a sign-in error.', ['negative', 'low', 'low']),
          step(5, 12, 'I returned later, signed in successfully, found the deposit, and closed the page.', ['positive', 'low', 'low'], { attempt: 2, action: 'Returned, signed in, and found the deposit.', result: 'succeeded' }),
        ], [[3, terminal(achieved, resolved, completed)]]),
        caseFile('phone-transfer', '07-24', '07-24T16:50', [
          step(2, 0, 'My login failed while I was trying to look up a transfer confirmation.', ['negative', 'medium', 'medium'], { objective: 'Find a transfer confirmation.', result: 'failed' }),
          step(4, 10, 'The first phone agent transferred my call to digital banking.', ['neutral', 'medium', 'medium'], { channel: phone, contact: 1, handoff: [phone, 3] }),
          step(4, 14, 'The digital banking agent picked up the transferred call and walked me through verification.', ['positive', 'medium', 'medium'], { channel: phone, contact: 1 }),
          step(5, 24, 'I signed in, found the transfer confirmation, and said the case could be closed.', ['positive', 'high', 'medium'], { action: 'Signed in and found the transfer confirmation.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed)]]),
        caseFile('unknown-last-event', '08-03', '08-02T20:16', [
          step(1, 0, 'I entered sign-in details to pull a tax statement.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'Retrieve a tax statement.', action: 'Entered sign-in details.' }),
          step(2, 2, 'I got an invalid password message.', ['negative', 'medium', 'medium']),
          step(undefined, 40, 'I remember a third attempt later. I am not sure how the session ended.', [], { untimed: true, sequence: 4, attempt: 3, expression: ['thought', 'The session ending is uncertain.', 'I am not sure how the session ended.'], action: 'Recalled a third sign-in attempt.', result: 'unknown' }),
        ], [[3, { issueResolution: unknown }]], { coverage: { path: 'partial', attempts: 'partial', handoffs: 'unknown' } }),
        caseFile('joint-access', '08-11', '08-10T23:12', [
          step(1, 0, 'I tried signing in to check the joint account before paying a bill.', ['neutral', 'low', 'high'], { attempt: 1, objective: 'Check the joint account before paying a bill.', action: 'Tried signing in.' }),
          step(2, 1, 'The site kept my sign-in on the error screen.', ['negative', 'medium', 'high']),
          step(4, 30, 'I reached phone support and listened while they reviewed the access restriction.', ['neutral', 'medium', 'high'], { channel: phone, contact: 1, action: 'Reached phone support and listened to the review.' }),
          step(5, 42, 'I still could not get in or pay the bill. The agent closed the call and said I would need another channel.', ['negative', 'high', 'high'], { channel: phone, contact: 1, result: 'failed' }),
        ], [[4, terminal(missed, unresolved, 'referredOut')]]),
        caseFile('separate-task', '08-19', '08-19T18:41', [
          step(1, 0, 'I tried to sign in to see whether I could replace my card online.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'Find out whether a replacement card could be ordered online.', action: 'Tried to sign in.' }),
          step(2, 2, 'The website rejected the sign-in twice before showing the help option.', ['negative', 'medium', 'medium']),
          step(3, 11, 'I entered the username manually and finally got to the dashboard.', ['positive', 'high', 'medium'], { attempt: 3, action: 'Entered the username manually.', result: 'succeeded' }),
          step(5, 16, 'Access was back and I found the replacement instructions. I signed out without ordering the card.', ['neutral', 'medium', 'medium'], { action: 'Found the replacement instructions and signed out without ordering.' }),
        ], [[4, terminal(partial, resolved, completed)]], { coverage: { attempts: 'partial' } }),
        caseFile('bookmark', '08-27', '08-27T15:36', [
          step(1, 0, 'I used my saved bookmark to check the account balance.', ['neutral', 'low', 'low'], { attempt: 1, objective: 'Check the account balance.', action: 'Opened the saved bookmark.' }),
          step(2, 1, 'That page accepted my entry and then sent me back to sign-in.', ['negative', 'low', 'low']),
          step(3, 5, 'I opened the homepage and used its login link instead.', ['neutral', 'low', 'low'], { attempt: 2, action: 'Used the homepage sign-in link.' }),
          step(5, 8, 'I got in from there, checked the balance, and signed out.', ['positive', 'low', 'low'], { action: 'Checked the balance and signed out.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed, used)]]),
        caseFile('device-check', '09-02', '09-01T22:26', [
          step(1, 0, 'I tried logging in on a new laptop to check a transfer.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'Check a transfer.', action: 'Tried logging in on a new laptop.' }),
          step(2, 2, 'The first sign-in on this laptop was rejected.', ['negative', 'medium', 'medium'], { result: 'failed' }),
          step(3, 4, 'I retried after confirming the device prompt.', ['neutral', 'medium', 'medium'], { attempt: 2, action: 'Retried after confirming the device prompt.' }),
          step(5, 5, 'I got to my accounts, checked the transfer, and left the session.', ['positive', 'low', 'medium'], { action: 'Checked the transfer and ended the session.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed)]]),
        caseFile('frustrated-access', '09-05', '09-05T17:10', [
          step(1, 0, 'I tried to log in to check a scheduled withdrawal.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'Check a scheduled withdrawal.', action: 'Tried to sign in.' }),
          step(2, 1, 'I got the same generic rejection I had seen earlier in the week.', ['negative', 'medium', 'medium']),
          step(3, 8, 'I was frustrated when the second try gave me no hint about what to fix.', ['negative', 'high', 'low'], { attempt: 2, expression: ['emotion', 'Frustration', 'I was frustrated'], action: 'Retried sign-in.' }),
          step(5, 10, 'I closed the browser without getting into the account or checking the withdrawal.', ['negative', 'medium', 'low'], { action: 'Closed the browser without checking the withdrawal.', result: 'failed' }),
        ], [[4, terminal(missed, unresolved, abandoned)]]),
        caseFile('fall-back-balance', '09-09', '09-09T17:49', [
          step(2, 0, 'I could not get past the web login before an appointment.', ['negative', 'medium', 'medium']),
          step(4, 7, 'I called and asked the agent to read the available balance to me.', ['neutral', 'low', 'medium'], { channel: phone, contact: 1, objective: 'Get the available balance.', action: 'Called and asked the agent for the available balance.' }),
          step(5, 12, 'The agent read the balance and ended the call. The website still rejected me.', ['positive', 'medium', 'medium'], { channel: phone, contact: 1 }),
        ], [[3, terminal(achieved, unresolved, completed, used)]]),
        caseFile('reopened-access', '09-13', '09-12T18:05', [
          step(2, 0, 'A rejected sign-in kept me from my account.', ['negative', 'medium', 'high']),
          step(4, 14, 'The agent walked me through sign-in verification.', ['neutral', 'medium', 'high'], { channel: phone, contact: 1 }),
          step(5, 20, 'I signed in and saw the balance. Support closed the case.', ['positive', 'high', 'high'], { eventKind: 'recoveryConfirmed', result: 'succeeded', action: 'Signed in and viewed the balance.' }),
          step(2, 1480, 'The error returned the next day when I tried to get in again.', ['negative', 'medium', 'high'], { action: 'Tried to sign in again the next day.', result: 'failed' }),
          step(4, 1490, 'Support reopened the case because the same access problem returned. It is still open.', ['neutral', 'medium', 'high'], { channel: phone, contact: 2, eventKind: 'caseReopened' }),
        ], [[3, terminal(achieved, resolved, completed)], [5, { ...open(unresolved), exitDisposition: unknown }]]),
        caseFile('browser-conflict', '09-17', '09-17T15:12', [
          step(2, 0, 'I thought the browser update caused the rejection.', ['negative', 'medium', 'low'], { expression: ['thought', 'The member suspected the browser update.', 'I thought the browser update caused the rejection.'] }),
          step(3, 6, 'The same error appeared on an older browser too.', ['negative', 'high', 'low'], { attempt: 2 }),
          step(4, 24, 'Diagnostic check: sign-in rejection reproduced on both browser versions. The trigger was not identified.', [], { channel: phone, contact: 1, source: diagnostic, diagnosticStatus: 'inconclusive' }),
          step(5, 26, 'The agent ended the call with access still blocked. I do not know the cause.', ['neutral', 'medium', 'low'], { channel: phone, contact: 1, expression: ['thought', 'Did not know what caused the access problem.', 'I do not know the cause'] }),
        ], [[4, terminal(undefined, unresolved, 'endedUnresolved')]], { coverage: { attempts: 'partial' } }),
        caseFile('priority-low-effort', '09-23', '09-22T23:51', [
          step(1, 0, 'The payment cutoff was close, so I tried the usual sign-in.', ['neutral', 'low', 'high'], { attempt: 1, action: 'Tried the usual sign-in.' }),
          step(2, 1, 'The form rejected the password immediately.', ['negative', 'low', 'high']),
          step(3, 2, 'I corrected the keyboard setting and entered it again.', ['neutral', 'low', 'high'], { attempt: 2, action: 'Corrected the keyboard setting and entered the password again.' }),
          step(5, 4, 'That opened my accounts. I made the payment and signed out.', ['positive', 'low', 'high'], { action: 'Made the payment and signed out.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed)]]),
        caseFile('last-day-follow-up', '09-30', '09-30T20:40', [
          step(1, 0, 'I needed to see my account activity and tried the saved login.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'View account activity.', action: 'Tried the saved login.' }),
          step(2, 2, 'The sign-in page showed a lock message.', ['negative', 'medium', 'medium']),
          step(4, 28, 'I sent a chat message and received a case number. The case remains open and I am still locked out.', ['neutral', 'medium', 'medium'], { channel: chat, contact: 1, action: 'Sent a chat message about the lockout.', result: 'pending' }),
        ], [[3, open(unresolved, missed)]], { observeToCutoff: true }),
      ],
    },
    {
      key: 'password-reset-failure', name: 'Password Reset Failure', domain: 'Account Access & Identity', status: 'established',
      channel: app, task: 'request-reset', capabilities: ['attempts', 'assistedContacts', 'handoffs', 'stageCompletion', 'resolutionTime'],
      stages: [
        ['Initiate Reset', 'Request password recovery.'],
        ['Reset Message Expected', 'Wait for the designated recovery message.'],
        ['Message Missing or Delayed', 'Observe a missing, delayed, or unusable recovery message.'],
        ['Retry / Alternate Recovery', 'Request a fresh message or use verified alternate recovery.'],
        ['Resolution / Escalation', 'Confirm password recovery or document referral or exit.', 'The new password and successful sign-in are explicitly confirmed.'],
      ],
      cases: [
        caseFile('late-mail', '04-08', '04-08T14:02', [
          step(1, 0, 'I requested a reset to get back into the app.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'Regain access to the app.', action: 'Requested a password reset.' }),
          step(2, 1, 'I expected the email in a minute or two.', ['neutral', 'low', 'low'], { expression: ['expectation', 'Email expected within minutes.', 'I expected the email in a minute or two.'] }),
          step(3, 12, 'The inbox was empty when I checked again.', ['negative', 'low', 'low'], { action: 'Checked the inbox again.' }),
          step(5, 29, 'The email finally arrived. I changed the password, signed in, and ended the recovery session.', ['positive', 'medium', 'low'], { milestone: true, result: 'succeeded', action: 'Use the delivered link and sign in with the new password.' }),
        ], [[4, terminal(achieved, resolved, completed)]]),
        caseFile('expired-url', '04-19', '04-18T22:51', [
          step(1, 0, 'I sent the reset request from the app.', ['neutral', 'low', 'low'], { attempt: 1, action: 'Sent a reset request from the app.' }),
          step(3, 43, 'The link loaded a page that said it had expired.', ['negative', 'medium', 'low'], { result: 'failed', action: 'Open the expired recovery link.' }),
          step(4, 48, 'I asked for a fresh link and opened the new one right away.', ['neutral', 'medium', 'low'], { attempt: 2, action: 'Request and open a fresh reset link.' }),
          step(5, 53, 'I set a new password and verified I could sign in before leaving the page.', ['positive', 'medium', 'low'], { action: 'Set a new password and verified sign-in.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed)]]),
        caseFile('repeat-no-mail', '04-29', '04-29T18:20', [
          step(1, 0, 'I requested a reset so I could retrieve a transfer receipt.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'Retrieve the transfer receipt.', action: 'Request a password reset.' }),
          step(3, 14, 'Nothing showed up in my inbox or junk folder.', ['negative', 'medium', 'medium']),
          step(4, 16, 'I submitted the request again and checked both folders.', ['negative', 'high', 'medium'], { attempt: 2, action: 'Resubmitted the request and checked both email folders.' }),
          step(5, 37, 'I left the account locked and stopped looking for the receipt when the second email did not appear.', ['negative', 'high', 'medium'], { action: 'Stopped looking for the receipt after the second email did not arrive.', result: 'failed' }),
        ], [[4, terminal(missed, unresolved, abandoned)]]),
        caseFile('verified-alternate', '05-06', '05-06T16:37', [
          step(1, 0, 'I requested password help but no reset email came through.', ['negative', 'low', 'medium'], { attempt: 1, action: 'Requested password help.' }),
          step(4, 26, 'I phoned in and completed the agent’s identity check.', ['neutral', 'high', 'medium'], { channel: phone, contact: 1, action: 'Complete phone identity verification.' }),
          step(4, 34, 'The same agent gave me a verified alternate recovery route.', ['neutral', 'medium', 'medium'], { channel: phone, contact: 1 }),
          step(5, 41, 'The alternate route let me reset and log in. I told the agent that finished what I needed.', ['positive', 'high', 'medium'], { action: 'Used the alternate recovery route to reset and sign in.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed, used)]]),
        caseFile('diagnostic-delay', '05-11', '05-11T13:03', [
          step(1, 0, 'I asked for a reset before the morning meeting.', ['neutral', 'low', 'medium'], { attempt: 1, action: 'Requested a reset before a meeting.' }),
          step(3, 8, 'I had not received the email by the time I checked my inbox.', ['negative', 'low', 'medium']),
          step(3, 17, 'Delivery observation: the synthetic mail queue released the first reset message 17 minutes after submission.', [], { source: diagnostic, diagnosticStatus: 'verified', knownDelay: 120 }),
          step(5, 21, 'The first email arrived. I followed that link and signed in with the new password, then closed the screen.', ['positive', 'medium', 'medium'], { action: 'Followed the first link and signed in with the new password.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed)]]),
        caseFile('delivery-disagrees', '05-23', '05-23T20:10', [
          step(1, 0, 'I requested a reset on my phone.', ['neutral', 'low', 'low'], { attempt: 1, action: 'Requested a reset on the phone.' }),
          step(3, 16, 'I thought the credit union never sent it, because my inbox showed nothing.', ['negative', 'medium', 'low'], { expression: ['thought', 'The member suspected it had not been sent.', 'I thought the credit union never sent it'] }),
          step(4, 24, 'Delivery observation: the receiving gateway accepted the reset message. Inbox placement could not be confirmed.', [], { source: diagnostic, diagnosticStatus: 'verified', channel: chat, contact: 1 }),
          step(5, 36, 'Chat left the recovery case open. I still cannot get back into the app.', ['neutral', 'medium', 'low'], { channel: chat, contact: 1 }),
        ], [[4, open(unresolved, missed)]]),
        caseFile('address-review', '05-31', '05-30T21:54', [
          step(1, 0, 'I sent the recovery request to the email on file.', ['neutral', 'low', 'medium'], { attempt: 1, action: 'Sent the recovery request to the email on file.' }),
          step(3, 18, 'The expected reset message did not show in the mailbox I checked.', ['negative', 'medium', 'medium']),
          step(4, 34, 'The agent told me to check the other mailbox I still use.', ['neutral', 'low', 'medium'], { channel: phone, contact: 1 }),
          step(5, 37, 'I found the message there, reset the password, and ended the call after signing in.', ['positive', 'medium', 'medium'], { action: 'Found the reset message in the other mailbox and reset the password.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed)]]),
        caseFile('stale-then-fresh', '06-06', '06-06T13:25', [
          step(2, 0, 'I opened the recovery email that had been sitting since yesterday.', ['neutral', 'low', 'low'], { action: 'Opened the recovery email from the previous day.' }),
          step(3, 1, 'That link said it was no longer valid.', ['negative', 'low', 'low']),
          step(4, 3, 'I requested a new one.', ['neutral', 'low', 'low'], { attempt: 2, sequence: 4, action: 'Requested a new recovery link.' }),
          step(5, 7, 'The new link worked. I signed in and closed the recovery page.', ['positive', 'low', 'low'], { action: 'Used the new link and signed in.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed)]], { noStart: true, coverage: { path: 'partial', attempts: 'partial' } }),
        caseFile('reset-without-login', '06-18', '06-18T14:44', [
          step(1, 0, 'I needed to get back into the app to read a message.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'Read the message in the app.' }),
          step(3, 20, 'The reset email took long enough that I had to step away.', ['negative', 'medium', 'low']),
          step(4, 78, 'I opened it later and the new password was accepted.', ['positive', 'medium', 'low'], { action: 'Opened the email later and set a new password.', result: 'succeeded' }),
          step(5, 82, 'Password recovery was finished, but I left without logging in to read the message.', ['neutral', 'low', 'low'], { action: 'Left without signing in to read the message.' }),
        ], [[4, terminal(missed, resolved, completed)]]),
        caseFile('follow-up-next-day', '06-30', '06-30T20:50', [
          step(1, 0, 'I requested a reset on the way home.', ['neutral', 'low', 'medium'], { attempt: 1, action: 'Requested a password reset on the way home.' }),
          step(3, 14, 'The reset email had not arrived when I checked after dinner.', ['negative', 'low', 'medium']),
          step(4, 21, 'I chatted with support and agreed to leave the case open until a callback.', ['neutral', 'medium', 'medium'], { channel: chat, contact: 1, action: 'Chatted with support and agreed to wait for a callback.' }),
          step(5, 1120, 'On the callback I completed verified recovery, changed the password, and agreed to close the case.', ['positive', 'high', 'medium'], { channel: phone, contact: 2, knownDelay: 2050, action: 'Completed verified recovery and changed the password during the callback.', result: 'succeeded' }),
        ], [[3, open(unresolved)], [4, terminal(achieved, resolved, completed, used)]]),
        caseFile('chat-expired', '07-04', '07-04T19:55', [
          step(3, 0, 'I opened a link that the site said had expired.', ['negative', 'low', 'low'], { action: 'Opened the expired reset link.', result: 'failed' }),
          step(4, 17, 'The chat agent asked me to request a fresh message while we stayed connected.', ['neutral', 'medium', 'low'], { channel: chat, contact: 1, attempt: 2 }),
          step(5, 31, 'The fresh link opened, I reset the password, and I ended the chat after signing in.', ['positive', 'medium', 'low'], { channel: chat, contact: 1, action: 'Opened the fresh link, reset the password, and signed in.', result: 'succeeded' }),
        ], [[3, terminal(achieved, resolved, completed)]], { noStart: true, coverage: { path: 'partial', attempts: 'partial' } }),
        caseFile('reset-screen-loop', '07-10', '07-10T14:57', [
          step(1, 0, 'I began a reset to regain access before paying a bill.', ['neutral', 'low', 'high'], { attempt: 1, objective: 'Regain access before paying a bill.', action: 'Started a password reset.' }),
          step(3, 4, 'The link loaded back into the request screen.', ['negative', 'medium', 'high']),
          step(4, 5, 'I asked for another email and tried its link.', ['negative', 'medium', 'high'], { attempt: 2, action: 'Requested another email and tried its link.' }),
          step(3, 8, 'That link also sent me back to the request screen.', ['negative', 'high', 'high'], { result: 'failed' }),
          step(5, 15, 'I stopped the reset without access or paying the bill.', ['negative', 'high', 'high'], { action: 'Stopped the reset without access or payment.', result: 'failed' }),
        ], [[5, terminal(missed, unresolved, abandoned)]]),
        caseFile('verification-still-pending', '07-21', '07-21T21:14', [
          step(4, 0, 'I phoned because the recovery message was not coming through.', ['negative', 'medium', 'medium'], { channel: phone, contact: 1, action: 'Called about the missing recovery message.' }),
          step(4, 9, 'The agent started verification but could not complete it before the call ended.', ['neutral', 'medium', 'medium'], { channel: phone, contact: 1 }),
          step(5, 13, 'My recovery is still incomplete. Support confirmed the follow-up is open.', ['neutral', 'medium', 'medium'], { channel: phone, contact: 1, result: 'pending' }),
        ], [[3, open(unresolved)]], { noStart: true, coverage: { path: 'partial', attempts: 'unknown' } }),
        caseFile('newest-link', '07-30', '07-30T17:33', [
          step(1, 0, 'I requested a reset and checked the mailbox.', ['neutral', 'low', 'low'], { attempt: 1, action: 'Requested a reset and checked the mailbox.' }),
          step(2, 3, 'I saw more than one reset email.', ['neutral', 'low', 'low']),
          step(3, 5, 'I was confused about which message I could use.', ['negative', 'medium', 'low'], { expression: ['emotion', 'Confusion', 'I was confused'] }),
          step(5, 9, 'I clicked the latest email, set a new password, and stopped after signing in.', ['positive', 'medium', 'low'], { action: 'Opened the latest email, set a new password, and signed in.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed)]]),
        caseFile('stopped-after-queue', '08-04', '08-04T19:09', [
          step(1, 0, 'I made a reset request because the app would not let me in.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'Regain access to the app.', action: 'Requested a reset.' }),
          step(3, 19, 'I still had nothing in the inbox.', ['negative', 'medium', 'medium']),
          step(4, 22, 'I joined the chat queue to see whether anyone could help.', ['neutral', 'medium', 'medium'], { channel: chat, action: 'Joined the chat queue to ask for help.' }),
          step(5, 42, 'I left the queue before an agent joined and gave up on the reset for the day.', ['negative', 'high', 'medium'], { channel: chat, action: 'Left the queue before an agent joined.', result: 'failed' }),
        ], [[4, terminal(missed, unresolved, abandoned)]]),
        caseFile('unverified-delivery', '08-12', '08-11T23:55', [
          step(1, 0, 'I asked for a text reset code instead of email.', ['neutral', 'low', 'medium'], { attempt: 1, action: 'Requested a text code instead of email.' }),
          step(3, 9, 'I did not see the code arrive.', ['negative', 'medium', 'medium']),
          step(4, 23, 'I cannot remember whether the screen sent another code or how the reset ended.', [], { untimed: true, result: 'unknown', expression: ['thought', 'Could not recall whether another code was sent or how the reset ended.', 'I cannot remember whether the screen sent another code or how the reset ended'] }),
        ], [[3, { issueResolution: unknown }]], { coverage: { path: 'partial', attempts: 'unknown', assistedContacts: 'unknown', handoffs: 'unknown' } }),
        caseFile('recovery-handoff', '08-21', '08-21T18:20', [
          step(3, 0, 'The lockout screen said recovery needed help.', ['negative', 'medium', 'high']),
          step(4, 11, 'The chat agent explicitly transferred my recovery case to a phone specialist who called me.', ['neutral', 'medium', 'high'], { channel: chat, contact: 1, handoff: [phone, 3] }),
          step(4, 29, 'The phone specialist reached me, verified me, and issued a fresh link.', ['neutral', 'high', 'high'], { channel: phone, contact: 2 }),
          step(5, 37, 'I changed the password via the specialist’s link and confirmed sign-in before the case closed.', ['positive', 'high', 'high'], { action: 'Changed the password and confirmed sign-in.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed, used)]]),
        caseFile('reopened-reset', '08-28', '08-27T18:25', [
          step(3, 0, 'The first reset link returned an error.', ['negative', 'medium', 'medium'], { result: 'failed' }),
          step(4, 12, 'Support issued a fresh recovery link after checking my identity.', ['neutral', 'medium', 'medium'], { channel: phone, contact: 1 }),
          step(5, 19, 'I reset the password, signed in, and support closed the case.', ['positive', 'medium', 'medium'], { action: 'Reset the password and signed in.', result: 'succeeded' }),
          step(3, 1470, 'The next day I was blocked again and the new reset link also failed.', ['negative', 'high', 'medium']),
          step(4, 1484, 'On my second call they reopened it; the issue is still present.', ['negative', 'medium', 'medium'], { channel: phone, contact: 2, eventKind: 'caseReopened', action: 'Called support a second time.' }),
        ], [[3, terminal(achieved, resolved, completed)], [5, { ...open(unresolved), exitDisposition: unknown }]]),
        caseFile('after-spam-check', '09-03', '09-03T15:52', [
          step(1, 0, 'I submitted the password reset form before breakfast.', ['neutral', 'low', 'low'], { attempt: 1, action: 'Submitted the password reset form.' }),
          step(3, 8, 'I could not find the email in the main inbox.', ['negative', 'low', 'low']),
          step(4, 11, 'The message in junk had the link I was expecting.', ['neutral', 'low', 'low'], { expression: ['expectation', 'Expected a message with the reset link.', 'the link I was expecting'] }),
          step(5, 16, 'I used it to reset, signed in, and finished the recovery session.', ['positive', 'low', 'low'], { action: 'Used the link from junk mail and signed in.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed)]]),
        caseFile('waited-two-codes', '09-08', '09-08T17:11', [
          step(1, 0, 'I requested a code before heading to work.', ['neutral', 'low', 'medium'], { attempt: 1, action: 'Requested a reset code.' }),
          step(2, 4, 'The screen asked me to wait for a text.', ['neutral', 'low', 'medium']),
          step(4, 11, 'When no text appeared I requested a second code.', ['negative', 'medium', 'medium'], { attempt: 2, action: 'Requested a second code when no text appeared.' }),
          step(5, 31, 'I eventually used the newer code to reset and signed in. I closed the app when that was done.', ['positive', 'medium', 'medium'], { action: 'Used the newer code to reset the password and sign in.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed)]]),
        caseFile('agent-referral', '09-14', '09-14T21:02', [
          step(3, 0, 'The recovery screen would not take the code from my email.', ['negative', 'medium', 'medium'], { result: 'failed' }),
          step(4, 18, 'The phone agent could not change the recovery route and referred me to the branch.', ['neutral', 'medium', 'medium'], { channel: phone, contact: 1 }),
          step(5, 22, 'The call ended with the password still unchanged. My next step is the branch referral.', ['neutral', 'medium', 'medium'], { channel: phone, contact: 1, result: 'failed' }),
        ], [[3, terminal(missed, unresolved, 'referredOut')]]),
        caseFile('delivery-later-known', '09-19', '09-18T22:12', [
          step(1, 0, 'I asked for a reset before paying a bill.', ['neutral', 'low', 'high'], { attempt: 1, objective: 'Regain access before paying a bill.', action: 'Requested a reset.' }),
          step(3, 35, 'No message had arrived by the time I shut the laptop.', ['negative', 'medium', 'high']),
          step(4, 43, 'A chat agent opened a case, and I was still unable to reset.', ['neutral', 'medium', 'high'], { channel: chat, contact: 1 }),
          step(5, 1620, 'I got the delayed message, reset the password, paid the bill, and confirmed closure.', ['positive', 'medium', 'high'], { knownDelay: 4320, action: 'Used the delayed reset message and paid the bill.', result: 'succeeded' }),
        ], [[3, open(unresolved)], [4, terminal(achieved, resolved, completed)]]),
        caseFile('unresolved-follow-up', '09-26', '09-26T14:37', [
          step(1, 0, 'I requested an email after the app forgot my sign-in.', ['neutral', 'low', 'medium'], { attempt: 1, action: 'Requested a reset email.' }),
          step(3, 16, 'The email never appeared while I was checking.', ['negative', 'medium', 'medium']),
          step(4, 19, 'I made a second request with the agent watching.', ['neutral', 'high', 'medium'], { channel: chat, contact: 1, attempt: 2, action: 'Made a second request with the agent watching.' }),
          step(5, 31, 'The agent left it open for another check. I have no usable reset message.', ['neutral', 'high', 'medium'], { channel: chat, contact: 1, result: 'pending' }),
        ], [[4, open(unresolved)]]),
        caseFile('last-shift-reset', '09-29', '09-29T23:19', [
          step(1, 0, 'I requested recovery because I needed access before my shift.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'Regain access before a work shift.', action: 'Requested password recovery.' }),
          step(3, 7, 'The email link immediately said it had expired.', ['negative', 'low', 'medium'], { result: 'failed' }),
          step(4, 13, 'I opened a help case before my shift and left it pending. The password is unchanged.', ['negative', 'medium', 'medium'], { channel: chat, contact: 1, action: 'Opened a help case before the shift.', result: 'pending' }),
        ], [[3, open(unresolved)]]),
      ],
    },
    {
      key: 'card-decline', name: 'Card Decline', domain: 'Cards', status: 'established',
      channel: pos, task: 'pay-with-original-card', capabilities: ['attempts', 'assistedContacts', 'handoffs', 'stageCompletion', 'resolutionTime'],
      stages: [
        ['Attempt Purchase', 'Present the original card for payment.'],
        ['Authorization Declined', 'Observe the payment rejection.'],
        ['Retry / Alternate Payment', 'Retry the original card or use a different payment method.'],
        ['Seek Explanation / Support', 'Ask for help with the original card decline.'],
        ['Resolution / Continued Decline', 'Record the purchase objective and original card outcome independently.', 'Use of the original card is explicitly confirmed.'],
      ],
      cases: [
        caseFile('insert-after-tap', '04-04', '04-04T18:31', [
          step(1, 0, 'I tapped the card to buy lunch.', ['neutral', 'low', 'low'], { attempt: 1, objective: 'Buy lunch.', action: 'Tapped the card.' }),
          step(2, 1, 'The tap came back declined.', ['negative', 'low', 'low'], { result: 'failed' }),
          step(3, 2, 'I inserted the same card and the payment went through.', ['positive', 'low', 'low'], { attempt: 2, action: 'Inserted the same card.', result: 'succeeded' }),
          step(5, 3, 'The cashier handed me the receipt and I left with lunch.', ['positive', 'low', 'low'], { milestone: true }),
        ], [[4, terminal(achieved, resolved, completed, 'notUsed')]]),
        caseFile('cash-at-market', '04-13', '04-13T20:24', [
          step(1, 0, 'I was buying produce at the market and presented my debit card.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'Buy produce.', action: 'Presented the debit card at the market.' }),
          step(2, 1, 'The reader rejected it twice, including when I inserted the chip.', ['negative', 'medium', 'medium'], { attempt: 2, action: 'Inserted the chip during a retry.', result: 'failed' }),
          step(3, 4, 'I paid in cash and left with the produce. The original card never went through.', ['neutral', 'low', 'medium'], { action: 'Pay in cash and leave with the purchase.', result: 'succeeded' }),
        ], [[3, terminal(achieved, unresolved, completed, used)]]),
        caseFile('second-card', '04-25', '04-24T22:18', [
          step(1, 0, 'I was paying for a prescription when my debit card was refused.', ['negative', 'low', 'high'], { attempt: 1, objective: 'Pick up the prescription.' }),
          step(3, 3, 'I charged the prescription to a different card and took it home.', ['neutral', 'low', 'high'], { action: 'Pay with a different card and pick up the prescription.', result: 'succeeded' }),
          step(4, 38, 'Phone support could not get the original card working and closed the call with the problem outstanding.', ['neutral', 'medium', 'high'], { channel: phone, contact: 1 }),
        ], [[3, terminal(achieved, unresolved, completed, used)]]),
        caseFile('left-checkout', '05-04', '05-04T17:46', [
          step(1, 0, 'I went to pay for a cart of groceries.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'Buy groceries.' }),
          step(2, 1, 'The register showed a decline without a reason.', ['negative', 'low', 'medium']),
          step(3, 5, 'The second try also failed and I had no other way to pay.', ['negative', 'medium', 'medium'], { attempt: 2, result: 'failed' }),
          step(5, 7, 'I left the cart at the store and went home without the groceries.', ['negative', 'medium', 'medium'], { action: 'Left the cart and went home without the groceries.' }),
        ], [[4, terminal(missed, unresolved, abandoned)]]),
        caseFile('original-card-later', '05-14', '05-13T20:05', [
          step(2, 0, 'The pharmacy payment was declined on the original card.', ['negative', 'medium', 'high'], { attempt: 1 }),
          step(3, 4, 'I paid with another card so I could pick up the medicine.', ['neutral', 'low', 'high'], { objective: 'Pick up the medicine.', action: 'Paid with another card.', result: 'succeeded' }),
          step(4, 62, 'A phone agent completed a card verification and asked me to test it again.', ['neutral', 'medium', 'high'], { channel: phone, contact: 1 }),
          step(5, 1390, 'The original card worked on my next purchase. I confirmed it and the support case closed.', ['positive', 'medium', 'high'], { attempt: 2, action: 'Used the original card on a later purchase and confirmed it worked.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed, used)]]),
        caseFile('do-not-retry', '05-20', '05-20T19:33', [
          step(2, 0, 'The first attempt to pay for parking was declined.', ['negative', 'low', 'low'], { attempt: 1, objective: 'Pay for parking.', result: 'failed' }),
          step(3, 2, 'I used coins and drove away without trying the card again.', ['neutral', 'low', 'low'], { action: 'Paid with coins and did not retry the card.', result: 'succeeded' }),
          step(5, 11, 'I had paid for parking, but I still do not know whether the original card is working. I did not pursue it further.', ['neutral', 'low', 'low'], { expression: ['thought', 'Did not know whether the original card still worked.', 'I still do not know whether the original card is working'] }),
        ], [[3, terminal(achieved, unknown, completed, used)]]),
        caseFile('multiple-terminals', '06-02', '06-02T15:53', [
          step(1, 0, 'I tried to buy hardware at the first register.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'Buy hardware.', action: 'Tried to pay at the first register.' }),
          step(2, 1, 'The first terminal declined the card.', ['negative', 'low', 'medium']),
          step(3, 4, 'We moved to another register. It declined there too.', ['negative', 'high', 'medium'], { attempt: 2, action: 'Moved to another register.', result: 'failed' }),
          step(2, 6, 'The cashier tried the second register again and it still rejected the charge.', ['negative', 'high', 'medium'], { attempt: 3 }),
          step(5, 8, 'I left without the hardware. I did not find out why the card was declined.', ['negative', 'medium', 'medium'], { action: 'Left without the hardware.' }),
        ], [[5, terminal(missed, unresolved, abandoned)]]),
        caseFile('concern-next-shop', '06-14', '06-14T20:06', [
          step(2, 0, 'The payment failed for my coffee.', ['negative', 'low', 'low'], { attempt: 1 }),
          step(3, 3, 'I paid in cash so I could take the coffee with me.', ['neutral', 'low', 'low'], { objective: 'Buy the coffee.', action: 'Paid in cash.', result: 'succeeded' }),
          step(4, 36, 'I am worried the same card will fail again. The phone agent left the case open.', ['negative', 'medium', 'low'], { channel: phone, contact: 1, expression: ['concern', 'Worried about another card failure.', 'I am worried the same card will fail again.'], additionalExpressions: [['emotion', 'Concern', 'I am worried the same card will fail again.']] }),
        ], [[3, { ...open(unresolved, achieved), workaroundUse: used }]]),
        caseFile('pin-retry', '06-24', '06-24T17:04', [
          step(1, 0, 'I inserted the card to buy a train ticket.', ['neutral', 'low', 'high'], { attempt: 1, objective: 'Buy a train ticket.', action: 'Insert the card to pay for the ticket.' }),
          step(2, 1, 'The terminal declined it after the first keypad entry.', ['negative', 'low', 'high']),
          step(3, 3, 'I re-entered my PIN and got the ticket on the original card. I left for the train.', ['positive', 'low', 'high'], { attempt: 2, action: 'Re-entered the PIN and bought the ticket on the original card.', result: 'succeeded' }),
        ], [[3, terminal(achieved, resolved, completed, 'notUsed')]]),
        caseFile('moved-to-phone', '07-05', '07-04T22:37', [
          step(2, 0, 'My original card was declined while trying to buy supplies.', ['negative', 'medium', 'medium'], { objective: 'Buy supplies.', result: 'failed' }),
          step(4, 31, 'The chat agent transferred my card issue to phone support.', ['neutral', 'medium', 'medium'], { channel: chat, contact: 1, handoff: [phone, 3] }),
          step(4, 46, 'Phone support called as arranged and checked the card.', ['neutral', 'medium', 'medium'], { channel: phone, contact: 2 }),
          step(5, 78, 'I put the supplies through on the original card and called back to close the issue.', ['positive', 'high', 'medium'], { action: 'Paid with the original card and called back to close the issue.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed)]]),
        caseFile('no-diagnostic-cause', '07-11', '07-11T18:18', [
          step(1, 0, 'I expected the card to work for the amount on the screen.', ['neutral', 'low', 'medium'], { attempt: 1, expression: ['expectation', 'Expected the amount to be approved.', 'I expected the card to work for the amount on the screen.'] }),
          step(2, 1, 'It said Declined despite the available balance I had just checked.', ['negative', 'medium', 'medium'], { action: 'Checked the available balance.' }),
          step(4, 23, 'Authorization observation: the synthetic trace contains a generic decline and no reason detail.', [], { channel: phone, contact: 1, source: diagnostic, diagnosticStatus: 'inconclusive' }),
          step(5, 31, 'The agent left the investigation open. I did not finish the purchase or get the card fixed.', ['neutral', 'medium', 'medium'], { channel: phone, contact: 1, result: 'pending' }),
        ], [[4, open(unresolved, missed)]]),
        caseFile('cash-and-retired-card', '07-19', '07-19T16:41', [
          step(2, 0, 'The card did not go through at the bakery.', ['negative', 'low', 'low'], { attempt: 1 }),
          step(3, 3, 'I paid cash and walked out with the order.', ['neutral', 'low', 'low'], { objective: 'Complete the bakery purchase.', action: 'Paid in cash and collected the order.', result: 'succeeded' }),
          step(5, 28, 'I put the original card away and decided to leave the unresolved decline alone.', ['neutral', 'low', 'low'], { action: 'Put away the original card and stopped pursuing the decline.' }),
        ], [[3, terminal(achieved, unresolved, completed, used)]]),
        caseFile('card-test-needed', '07-27', '07-27T20:12', [
          step(2, 0, 'The terminal refused the payment at the counter.', ['negative', 'low', 'medium'], { attempt: 1 }),
          step(4, 18, 'I called, and the agent said a verification was complete and asked me to test the card.', ['neutral', 'medium', 'medium'], { channel: phone, contact: 1, action: 'Called about the declined card.' }),
          step(5, 22, 'The case is open until I try it again. I do not know whether the card will work.', ['neutral', 'low', 'medium'], { result: 'pending', expression: ['concern', 'Uncertain whether the card would work on another attempt.', 'I do not know whether the card will work'] }),
        ], [[3, open(unknown)]]),
        caseFile('delayed-test', '08-02', '08-02T14:10', [
          step(2, 0, 'The original card failed while I was picking up breakfast.', ['negative', 'low', 'low'], { attempt: 1, objective: 'Pick up breakfast.', result: 'failed' }),
          step(3, 2, 'I paid another way and took the order.', ['neutral', 'low', 'low'], { action: 'Paid another way and took the order.', result: 'succeeded' }),
          step(4, 75, 'I spoke with card support and verified the previous transaction.', ['neutral', 'medium', 'low'], { channel: phone, contact: 1, action: 'Spoke with card support and verified the previous transaction.' }),
          step(5, 3000, 'I used the card successfully two days later and told support to close the case.', ['positive', 'medium', 'low'], { attempt: 2, knownDelay: 1440, action: 'Used the card successfully two days later and asked to close the case.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed, used)]]),
        caseFile('interrupted-record', '08-09', '08-08T21:23', [
          step(2, 0, 'I remember the terminal refusing the first card.', ['negative', 'low', 'low']),
          step(undefined, 14, 'There was another attempt, but I cannot say which card I used or when.', [], { untimed: true, sequence: 3, expression: ['thought', 'Could not recall which card was used or when.', 'I cannot say which card I used or when'] }),
          step(5, 28, 'I no longer remember whether I finished the purchase.', [], { untimed: true, result: 'unknown' }),
        ], [[3, { objectiveCompletion: unknown }]], { noStart: true, coverage: { path: 'partial', attempts: 'unknown', assistedContacts: 'unknown', handoffs: 'unknown' } }),
        caseFile('swipe-after-chip', '08-15', '08-15T22:26', [
          step(1, 0, 'I offered the card for a meal.', ['neutral', 'low', 'low'], { attempt: 1, objective: 'Buy a meal.', action: 'Presented the card for the meal.' }),
          step(2, 1, 'The first reader rejected the card.', ['negative', 'low', 'low']),
          step(3, 3, 'At the second reader the same card was accepted. I paid and left with the meal.', ['positive', 'medium', 'low'], { attempt: 2, action: 'Paid with the same card at a second reader.', result: 'succeeded' }),
        ], [[3, terminal(achieved, resolved, completed)]]),
        caseFile('could-not-complete', '08-23', '08-23T21:32', [
          step(2, 0, 'My card was declined at the pharmacy counter.', ['negative', 'medium', 'high'], { attempt: 1 }),
          step(4, 12, 'Phone support stayed on the line while I tried the card once more.', ['neutral', 'medium', 'high'], { channel: phone, contact: 1 }),
          step(3, 16, 'The retry with the same card also failed.', ['negative', 'high', 'high'], { attempt: 2, action: 'Retried the original card.', result: 'failed' }),
          step(5, 34, 'I left without the order. The agent marked the case closed with the card issue unresolved.', ['negative', 'high', 'high'], { action: 'Left without the order.' }),
        ], [[4, terminal(missed, unresolved, 'endedUnresolved')]]),
        caseFile('split-order', '08-31', '08-31T19:02', [
          step(1, 0, 'I tried to put the whole order on the card.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'Pay for the whole order on the card.', action: 'Tried to charge the whole order to the card.' }),
          step(2, 1, 'The payment was declined.', ['negative', 'low', 'medium']),
          step(3, 7, 'I used cash to buy two items and put the rest back.', ['neutral', 'medium', 'medium'], { action: 'Bought two items with cash and put the rest back.', result: 'partial' }),
          step(5, 9, 'I left with only part of the order and the original card was still declined.', ['neutral', 'medium', 'medium']),
        ], [[4, terminal(partial, unresolved, completed, used)]]),
        caseFile('relieved-at-checkout', '09-04', '09-04T17:31', [
          step(1, 0, 'I presented the card for the supplies on my list.', ['neutral', 'low', 'low'], { attempt: 1, objective: 'Buy the supplies on the list.', action: 'Presented the card.' }),
          step(2, 1, 'The contactless attempt was rejected.', ['negative', 'low', 'low']),
          step(3, 3, 'The second attempt cleared. I was relieved I could pay and leave with everything.', ['positive', 'low', 'low'], { attempt: 2, expression: ['emotion', 'Relief', 'I was relieved'], result: 'succeeded' }),
        ], [[3, terminal(achieved, resolved, completed)]]),
        caseFile('generic-authorization', '09-08', '09-08T22:12', [
          step(2, 0, 'I assumed the store terminal was the reason for the first decline.', ['negative', 'low', 'medium'], { expression: ['thought', 'Suspected the store terminal caused the first decline.', 'I assumed the store terminal was the reason for the first decline'] }),
          step(3, 6, 'A second register showed the same rejection on that card.', ['negative', 'medium', 'medium'], { attempt: 2, result: 'failed' }),
          step(4, 29, 'Diagnostic observation: the same generic decline was recorded at both registers. Cause remains undetermined.', [], { channel: phone, contact: 1, source: diagnostic, diagnosticStatus: 'inconclusive' }),
          step(5, 34, 'Support ended the call without resolving the card issue. I left the store without buying the item.', ['negative', 'medium', 'medium'], { action: 'Left the store without the item.' }),
        ], [[4, terminal(missed, unresolved, 'endedUnresolved')]], { coverage: { attempts: 'partial' } }),
        caseFile('reopened-cards', '09-12', '09-11T17:15', [
          step(2, 0, 'The original card failed at my first stop.', ['negative', 'medium', 'medium']),
          step(4, 30, 'I called card support and went through a verification.', ['neutral', 'medium', 'medium'], { channel: phone, contact: 1, action: 'Called card support and completed verification.' }),
          step(5, 60, 'I paid on the original card at the store later and confirmed the case could close.', ['positive', 'medium', 'medium'], { action: 'Paid with the original card and agreed to close the case.', result: 'succeeded' }),
          step(2, 1540, 'The same card was declined on my next purchase the following day.', ['negative', 'high', 'medium']),
          step(4, 1558, 'I phoned again, and support reopened the unresolved case.', ['neutral', 'medium', 'medium'], { channel: phone, contact: 2, eventKind: 'caseReopened', action: 'Called support again.' }),
        ], [[3, terminal(achieved, resolved, completed)], [5, { ...open(unresolved), exitDisposition: unknown }]]),
        caseFile('second-authorization', '09-15', '09-15T19:48', [
          step(1, 0, 'I inserted the original card to pay for fuel.', ['neutral', 'low', 'medium'], { attempt: 1, objective: 'Buy fuel.', action: 'Inserted the original card at the pump.' }),
          step(2, 1, 'The first authorization never completed and the pump displayed a decline.', ['negative', 'low', 'medium'], { result: 'failed' }),
          step(3, 4, 'At the cashier the same card was accepted, and I finished buying fuel and left.', ['positive', 'medium', 'medium'], { attempt: 2, action: 'Finished buying fuel with the same card at the cashier.', result: 'succeeded' }),
        ], [[3, terminal(achieved, resolved, completed)]]),
        caseFile('cash-original-unverified', '09-21', '09-21T16:19', [
          step(2, 0, 'The card reader declined the purchase at the kiosk.', ['negative', 'low', 'low']),
          step(3, 8, 'I paid the attendant cash and got the item.', ['neutral', 'low', 'low'], { objective: 'Buy the item at the kiosk.', action: 'Paid the attendant in cash.', result: 'succeeded' }),
          step(5, 12, 'I left without testing that card again, so I cannot say if the issue cleared.', ['neutral', 'low', 'low'], { expression: ['thought', 'Did not know if the issue cleared because the original card was not retested.', 'I cannot say if the issue cleared'] }),
        ], [[3, terminal(achieved, unknown, completed, used)]]),
        caseFile('open-card-review', '09-28', '09-27T23:49', [
          step(2, 0, 'The card declined when I went to pay for dinner.', ['negative', 'low', 'medium'], { attempt: 1, objective: 'Pay for dinner.', result: 'failed' }),
          step(3, 4, 'I used a different card to settle the bill.', ['neutral', 'low', 'medium'], { action: 'Used another card to settle the bill.', result: 'succeeded' }),
          step(4, 16, 'I spoke to card support and they left the review open because the original card was still failing.', ['neutral', 'medium', 'medium'], { channel: phone, contact: 1, action: 'Spoke with card support.', result: 'pending' }),
        ], [[3, { ...open(unresolved, achieved), workaroundUse: used }]]),
      ],
    },
    {
      key: 'transfer-recipient-setup-failure', name: 'Transfer Recipient Setup Failure', domain: 'Transfers & Payments', status: 'emerging',
      channel: web, task: 'save-recipient', capabilities: ['attempts', 'assistedContacts', 'handoffs', 'stageCompletion', 'resolutionTime'],
      stages: [
        ['Start Recipient Setup', 'Open the recipient setup flow.'],
        ['Enter Recipient Details', 'Enter and review the destination details.'],
        ['Validation / Form Failure', 'Observe a field or form rejection.'],
        ['Retry / Re-enter Information', 'Correct recipient details or seek help entering them.'],
        ['Complete Setup / Seek Help / Abandon', 'Record the setup outcome separately from any transfer.', 'The recipient save is explicitly confirmed.'],
      ],
      cases: [
        caseFile('format-corrected', '04-07', '04-07T16:01', [
          step(1, 0, 'I opened recipient setup to add someone I pay regularly.', ['neutral', 'low', 'low'], { objective: 'Add a recipient for future payments.', action: 'Open recipient setup.' }),
          step(3, 3, 'The form rejected the code with a dash in it.', ['negative', 'low', 'low'], { attempt: 1 }),
          step(4, 6, 'I removed the dash and saved the recipient successfully.', ['positive', 'low', 'low'], { attempt: 2, action: 'Removed the dash and saved the recipient.', result: 'succeeded' }),
          step(5, 8, 'The recipient was on my list. I signed out because setup was all I needed today.', ['positive', 'low', 'low'], { milestone: true }),
        ], [[4, terminal(achieved, resolved, completed)]]),
        caseFile('required-field', '04-20', '04-20T18:42', [
          step(2, 0, 'I filled every field marked required to pay the contractor.', ['neutral', 'medium', 'medium'], { objective: 'Pay the contractor.', action: 'Filled the fields marked required.' }),
          step(3, 2, 'I got a general warning without a field name.', ['negative', 'medium', 'medium'], { attempt: 1 }),
          step(4, 13, 'I entered the details again and the same warning blocked saving.', ['negative', 'high', 'medium'], { attempt: 2, action: 'Re-entered the details.', result: 'failed' }),
          step(5, 21, 'I stopped the transfer without adding the recipient or paying.', ['negative', 'high', 'medium'], { action: 'Stopped without adding the recipient or paying.' }),
        ], [[4, terminal(missed, unresolved, abandoned)]]),
        caseFile('chat-direct', '05-01', '04-30T15:59', [
          step(4, 0, 'I opened chat from the setup form and asked which name it needed.', ['neutral', 'low', 'medium'], { channel: chat, contact: 1, action: 'Opened chat and asked which name to enter.' }),
          step(4, 6, 'The same agent clarified which recipient name to enter after my earlier save failed.', ['positive', 'medium', 'medium'], { channel: chat, contact: 1 }),
          step(5, 12, 'I entered the suggested name, saved the recipient, and ended chat. I did not send the transfer.', ['positive', 'medium', 'medium'], { attempt: 2, milestone: true, action: 'Entered the suggested name and saved the recipient.', result: 'succeeded' }),
        ], [[3, terminal(undefined, resolved, completed)]], { noStart: true, coverage: { path: 'partial', attempts: 'partial' } }),
        caseFile('separate-transfer-task', '05-08', '05-08T20:45', [
          step(1, 0, 'I opened setup because I needed to send a reimbursement today.', ['neutral', 'low', 'high'], { objective: 'Send the reimbursement today.', action: 'Open recipient setup to prepare the transfer.' }),
          step(3, 3, 'Saving was blocked by the recipient form.', ['negative', 'medium', 'high'], { attempt: 1 }),
          step(4, 9, 'After re-entering the destination, I could save it.', ['positive', 'medium', 'high'], { attempt: 2, action: 'Re-enter the destination and save the recipient.' }),
          step(5, 14, 'The recipient was set up, but I ended the session before sending the reimbursement.', ['neutral', 'medium', 'high'], { milestone: true, action: 'Ended the session before sending the reimbursement.' }),
        ], [[4, terminal(partial, resolved, completed)]]),
        caseFile('other-payment-method', '05-17', '05-16T23:51', [
          step(2, 0, 'I entered the landlord as a new recipient to make this month’s payment.', ['neutral', 'medium', 'high'], { objective: 'Make the monthly payment to the landlord.', action: 'Entered the landlord as a new recipient.' }),
          step(3, 4, 'The setup form would not accept the account type.', ['negative', 'medium', 'high'], { attempt: 1 }),
          step(4, 7, 'My second choice was rejected too.', ['negative', 'high', 'high'], { attempt: 2 }),
          step(5, 16, 'I paid the landlord through a different service and stopped trying to save the recipient here.', ['neutral', 'high', 'high'], { action: 'Paid the landlord through another service.', result: 'succeeded' }),
        ], [[4, terminal(achieved, unresolved, completed, used)]]),
        caseFile('confusing-label', '05-28', '05-28T16:31', [
          step(2, 0, 'I was confused because the field label and example used different names.', ['negative', 'medium', 'low'], { expression: ['emotion', 'Confusion', 'I was confused'] }),
          step(3, 6, 'I put in the name from the example and it still would not save.', ['negative', 'medium', 'low'], { attempt: 1, action: 'Entered the name from the example.', result: 'failed' }),
          step(4, 18, 'I asked chat for help and they said they needed to check the instructions.', ['neutral', 'medium', 'low'], { channel: chat, contact: 1, action: 'Asked chat for help.' }),
          step(5, 23, 'The setup remains blocked and the agent kept the inquiry open.', ['neutral', 'medium', 'low'], { channel: chat, contact: 1 }),
        ], [[4, open(unresolved)]]),
        caseFile('synthetic-validation-rule', '06-04', '06-04T14:05', [
          step(2, 0, 'I tried to paste the destination number from the message I received.', ['neutral', 'medium', 'medium'], { action: 'Tried pasting the destination number.' }),
          step(3, 3, 'The form would not save and the field was highlighted.', ['negative', 'medium', 'medium'], { attempt: 1 }),
          step(3, 5, 'Form diagnostic: the synthetic validation trace recorded a leading whitespace rejection for this submission.', [], { source: diagnostic, diagnosticStatus: 'verified', knownDelay: 90 }),
          step(4, 9, 'I typed it by hand and saved the person without pasting.', ['positive', 'medium', 'medium'], { attempt: 2, action: 'Typed the destination manually and saved the recipient.', result: 'succeeded' }),
          step(5, 14, 'I verified the recipient was listed and ended setup.', ['positive', 'low', 'medium'], { milestone: true }),
        ], [[5, terminal(achieved, resolved, completed)]]),
        caseFile('abandoned-before-chat', '06-15', '06-15T19:25', [
          step(1, 0, 'I opened the form to add the recipient before leaving work.', ['neutral', 'low', 'low'], { objective: 'Add a recipient before leaving work.', action: 'Opened recipient setup.' }),
          step(2, 3, 'I could not tell which number the form meant.', ['negative', 'medium', 'low'], { expression: ['thought', 'Could not tell which number the form requested.', 'I could not tell which number the form meant'] }),
          step(3, 6, 'My only save attempt failed with an invalid number warning.', ['negative', 'medium', 'low'], { attempt: 1 }),
          step(5, 9, 'I closed the site and abandoned setup without adding anyone.', ['negative', 'low', 'low'], { action: 'Leave the site without adding the recipient.' }),
        ], [[4, terminal(missed, unresolved, abandoned)]]),
        caseFile('recipient-choice', '06-26', '06-26T22:41', [
          step(2, 0, 'I selected the option that sounded closest to the account.', ['neutral', 'low', 'medium']),
          step(3, 2, 'The choice triggered a warning and did not save.', ['negative', 'medium', 'medium'], { attempt: 1 }),
          step(4, 10, 'I read the instructions and picked the other option.', ['neutral', 'medium', 'medium'], { attempt: 2, action: 'Read the instructions and selected the other option.' }),
          step(5, 13, 'I saved the recipient and sent the payment before leaving the site.', ['positive', 'medium', 'medium'], { action: 'Saved the recipient and sent the payment.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed)]]),
        caseFile('late-chat-wrap-up', '07-01', '07-01T23:55', [
          step(3, 0, 'The form rejected my submission when I tried to add the payee.', ['negative', 'medium', 'medium'], { attempt: 1, objective: 'Add the payee.', result: 'failed' }),
          step(4, 10, 'I connected to chat and the agent checked the error with me.', ['neutral', 'medium', 'medium'], { channel: chat, contact: 1, action: 'Connected to chat to review the error.' }),
          step(5, 26, 'We corrected the destination and saved it. I ended the chat with setup complete.', ['positive', 'medium', 'medium'], { knownDelay: 1620, action: 'Corrected the destination with the agent and saved it.', result: 'succeeded' }),
        ], [[3, terminal(achieved, resolved, completed)]]),
        caseFile('account-type-repeat', '07-06', '07-06T20:51', [
          step(2, 0, 'I entered the recipient and chose the checking account option.', ['neutral', 'medium', 'medium'], { action: 'Entered the recipient and selected checking.' }),
          step(3, 2, 'The form rejected the first choice.', ['negative', 'medium', 'medium'], { attempt: 1 }),
          step(4, 4, 'I selected the savings option and re-entered the details.', ['neutral', 'medium', 'medium'], { attempt: 2, action: 'Selected savings and re-entered the details.' }),
          step(3, 6, 'It rejected the second choice with the same warning.', ['negative', 'high', 'medium'], { result: 'failed' }),
          step(5, 9, 'I left the form without saving the recipient and stopped for the day.', ['negative', 'high', 'medium'], { action: 'Left without saving the recipient.' }),
        ], [[5, terminal(missed, unresolved, abandoned)]]),
        caseFile('phone-after-chat', '07-16', '07-16T17:22', [
          step(3, 0, 'The site would not save the destination after I entered the numbers.', ['negative', 'medium', 'high'], { attempt: 1, action: 'Entered the destination numbers.', result: 'failed' }),
          step(4, 13, 'The chat agent handed my case to phone support for a callback.', ['neutral', 'medium', 'high'], { channel: chat, contact: 1, handoff: [phone, 3] }),
          step(4, 43, 'Phone support called and helped me pick the applicable recipient type.', ['positive', 'high', 'high'], { channel: phone, contact: 2 }),
          step(5, 58, 'I saved the payee and sent the transfer. We closed the case on the call.', ['positive', 'high', 'high'], { attempt: 2, action: 'Saved the payee and sent the transfer.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed)]]),
        caseFile('recipient-still-pending', '07-27', '07-27T15:28', [
          step(2, 0, 'I entered the recipient so I could pay a family member.', ['neutral', 'low', 'medium'], { objective: 'Pay a family member.', action: 'Entered a recipient.' }),
          step(3, 3, 'The form still showed a validation issue after I checked the fields.', ['negative', 'medium', 'medium'], { attempt: 1, action: 'Checked the recipient fields.' }),
          step(4, 18, 'I asked chat about it and the agent left an open ticket because setup was still blocked.', ['neutral', 'medium', 'medium'], { channel: chat, contact: 1, action: 'Asked chat about the validation issue.', result: 'pending' }),
        ], [[3, open(unresolved, missed)]]),
        caseFile('uncertain-setup', '08-03', '08-02T19:17', [
          step(3, 0, 'I recall an error after saving the recipient.', ['negative', 'medium', 'medium']),
          step(undefined, 25, 'I remember opening the form again. I do not remember whether I saved the recipient.', [], { untimed: true, sequence: 3, action: 'Reopened the form.' }),
          step(5, 50, 'I never confirmed whether the payee was added or whether a transfer started.', [], { untimed: true, result: 'unknown', expression: ['thought', 'Did not confirm whether the payee was added or the transfer started.', 'I never confirmed whether the payee was added or whether a transfer started'] }),
        ], [[3, { objectiveCompletion: unknown, issueResolution: unknown }]], { noStart: true, coverage: { path: 'partial', attempts: 'unknown', assistedContacts: 'unknown', handoffs: 'unknown' } }),
        caseFile('chat-direct-confirmed', '08-10', '08-10T21:23', [
          step(4, 0, 'I opened chat from the rejection notice to ask for instructions.', ['neutral', 'low', 'medium'], { channel: chat, contact: 1, action: 'Opened chat from the rejection notice.' }),
          step(2, 5, 'While the agent stayed on chat I filled in the missing recipient detail.', ['neutral', 'medium', 'medium'], { action: 'Filled in the missing detail with the agent on chat.' }),
          step(5, 8, 'I saved the destination for later, which was my only task, then ended the chat.', ['positive', 'medium', 'medium'], { milestone: true, objective: 'Save the destination for later.', action: 'Saved the destination and ended chat.', result: 'succeeded' }),
        ], [[3, terminal(achieved, resolved, completed)]], { noStart: true, coverage: { path: 'partial', attempts: 'partial' } }),
        caseFile('validation-disagrees', '08-18', '08-18T14:39', [
          step(2, 0, 'I thought the account type was the only problem with what I entered.', ['neutral', 'medium', 'low'], { expression: ['thought', 'Thought the account type was the only entry problem.', 'I thought the account type was the only problem with what I entered'] }),
          step(3, 2, 'It failed again after I changed the type.', ['negative', 'medium', 'low'], { attempt: 1, action: 'Changed the account type.', result: 'failed' }),
          step(3, 10, 'Form diagnostic: the rejection was shown for both account types. The failed-field detail was not captured.', [], { source: diagnostic, diagnosticStatus: 'inconclusive' }),
          step(5, 14, 'I left the recipient unsaved and stopped after the second error.', ['negative', 'medium', 'low'], { action: 'Stopped after the second failure without saving.' }),
        ], [[4, terminal(missed, unresolved, abandoned)]], { coverage: { attempts: 'partial' } }),
        caseFile('delayed-recipient-check', '08-29', '08-28T19:51', [
          step(1, 0, 'I began setup for a payment that could wait overnight.', ['neutral', 'low', 'low'], { objective: 'Set up the recipient for a payment that could wait overnight.', action: 'Started recipient setup.' }),
          step(3, 4, 'The first attempt did not save.', ['negative', 'low', 'low'], { attempt: 1 }),
          step(4, 21, 'Chat opened a review while I was still unable to add the recipient.', ['neutral', 'medium', 'low'], { channel: chat, contact: 1 }),
          step(5, 1580, 'The next day I saved the payee and finished my payment. I confirmed they could close the review.', ['positive', 'medium', 'low'], { attempt: 2, knownDelay: 280, action: 'Saved the payee and completed payment the next day.', result: 'succeeded' }),
        ], [[3, open(unresolved)], [4, terminal(achieved, resolved, completed)]]),
        caseFile('clear-example-expectation', '09-01', '09-01T18:20', [
          step(1, 0, 'I expected the form to show an example for each number.', ['neutral', 'low', 'medium'], { expression: ['expectation', 'Examples for each numeric field.', 'I expected the form to show an example for each number.'] }),
          step(2, 4, 'I was setting up a new person so I could send a payment.', ['neutral', 'medium', 'medium'], { objective: 'Send a payment to a new recipient.' }),
          step(3, 9, 'The first entry failed and the message did not name a field.', ['negative', 'medium', 'medium'], { attempt: 1 }),
          step(4, 16, 'I checked the destination in the setup instructions and retried with the right number.', ['neutral', 'medium', 'medium'], { attempt: 2, action: 'Checked the instructions and retried with the correct number.' }),
          step(5, 21, 'The recipient saved and I sent the payment before closing the session.', ['positive', 'medium', 'medium'], { action: 'Saved the recipient and sent the payment.', result: 'succeeded' }),
        ], [[5, terminal(achieved, resolved, completed)]]),
        caseFile('not-yet-transferred', '09-06', '09-06T17:33', [
          step(2, 0, 'I entered the recipient to prepare the reimbursement.', ['neutral', 'medium', 'medium'], { objective: 'Prepare a reimbursement.', action: 'Entered the recipient.' }),
          step(3, 3, 'The first submission was rejected.', ['negative', 'medium', 'medium'], { attempt: 1 }),
          step(5, 23, 'I corrected it and setup now works. The case remains open until I confirm the transfer.', ['neutral', 'high', 'medium'], { attempt: 2, action: 'Corrected the recipient details.', result: 'succeeded' }),
        ], [[3, open(resolved)]]),
        caseFile('stage-first-then-back', '09-10', '09-10T20:27', [
          step(3, 0, 'I got an error as soon as the form tried to save.', ['negative', 'medium', 'medium'], { attempt: 1 }),
          step(2, 10, 'I went back to the entry form and filled in the missing part.', ['neutral', 'medium', 'medium'], { action: 'Returned to the entry form and filled in the missing part.' }),
          step(4, 14, 'I saved on the second try.', ['positive', 'medium', 'medium'], { attempt: 2, action: 'Saved on the second try.', result: 'succeeded' }),
          step(5, 17, 'I ended the setup after seeing the new recipient on the list.', ['positive', 'low', 'medium'], { action: 'Checked the recipient list and ended setup.' }),
        ], [[4, terminal(achieved, resolved, completed)]]),
        caseFile('quick-alternate', '09-15', '09-15T22:18', [
          step(2, 0, 'I entered a new recipient because the amount was due that evening.', ['neutral', 'low', 'high'], { action: 'Entered a new recipient for the payment due that evening.' }),
          step(3, 2, 'The form would not accept my submission.', ['negative', 'low', 'high'], { attempt: 1 }),
          step(5, 8, 'I sent the amount through another service and closed the form. This recipient is still unsaved.', ['neutral', 'medium', 'high'], { action: 'Sent the amount through another service.', result: 'succeeded' }),
        ], [[3, terminal(achieved, unresolved, completed, used)]]),
        caseFile('reopened-recipient', '09-20', '09-19T20:11', [
          step(3, 0, 'The setup failed at the final confirmation.', ['negative', 'medium', 'medium'], { attempt: 1 }),
          step(4, 12, 'An agent guided me through fresh entry in chat.', ['neutral', 'high', 'medium'], { channel: chat, contact: 1 }),
          step(5, 17, 'I saved the recipient and we closed the setup case.', ['positive', 'high', 'medium'], { attempt: 2, action: 'Saved the recipient and closed the setup case.', result: 'succeeded' }),
          step(3, 1410, 'The next day the recipient was gone and saving failed again.', ['negative', 'high', 'medium'], { attempt: 3, result: 'failed' }),
          step(4, 1425, 'A second chat reopened the case, and the recipient is still unavailable.', ['negative', 'medium', 'medium'], { channel: chat, contact: 2, eventKind: 'caseReopened' }),
        ], [[3, terminal(achieved, resolved, completed)], [5, { ...open(unresolved), exitDisposition: unknown }]]),
        caseFile('dropped-setup', '09-25', '09-25T16:49', [
          step(1, 0, 'I started adding the recipient before my meeting.', ['neutral', 'low', 'low'], { objective: 'Add a recipient before a meeting.', action: 'Started adding the recipient.' }),
          step(3, 3, 'The form rejected the first attempt.', ['negative', 'low', 'low'], { attempt: 1 }),
          step(3, 8, 'I saved the same entry again with a corrected name and got another error.', ['negative', 'medium', 'low'], { attempt: 2, action: 'Retried the same entry with a corrected name.', result: 'failed' }),
          step(5, 12, 'I closed the setup page and did not add the person.', ['negative', 'medium', 'low'], { action: 'Closed the setup page without adding the recipient.' }),
        ], [[4, terminal(missed, unresolved, abandoned)]]),
        caseFile('pending-month-end', '09-30', '09-29T23:45', [
          step(2, 0, 'I put the recipient details into the web form late in the evening.', ['neutral', 'low', 'high'], { action: 'Entered recipient details in the web form.' }),
          step(3, 9, 'It would not save after the last field.', ['negative', 'medium', 'high'], { attempt: 1 }),
          step(4, 21, 'Chat opened a ticket and left it pending because I still could not add the destination.', ['neutral', 'medium', 'high'], { channel: chat, contact: 1, result: 'pending' }),
        ], [[3, open(unresolved)]]),
      ],
    },
    {
      key: 'service-wait-time', name: 'Service Wait Time', domain: 'Support & Resolution', status: 'established',
      channel: phone, capabilities: ['assistedContacts', 'handoffs', 'stageCompletion', 'resolutionTime'],
      stages: [
        ['Seek Assistance', 'Initiate a support request.'],
        ['Enter Queue', 'Join the queue or receive a queue option.'],
        ['Extended Wait', 'Observe delay, a queue exit, or a callback option.'],
        ['Interaction Begins', 'Reach an agent or receive the return call.'],
        ['Resolution / Follow-up', 'Record the status of the support objective and any follow-up.', 'The member explicitly confirms the requested assistance was delivered.'],
      ],
      cases: [
        caseFile('normal-queue', '04-06', '04-06T16:14', [
          step(1, 0, 'I called to confirm the payment cutoff.', ['neutral', 'low', 'low'], { objective: 'Confirm the payment cutoff.', action: 'Called for the payment cutoff.' }),
          step(2, 1, 'The automated line put me into the regular queue.', [], { source: event, eventKind: 'queueEntered' }),
          step(4, 5, 'The agent picked up and looked up the cutoff.', ['neutral', 'low', 'low'], { contact: 1 }),
          step(5, 8, 'I got the answer and ended the call. The wait was reasonable.', ['positive', 'low', 'low'], { contact: 1, action: 'Ended the call after getting the cutoff.', result: 'succeeded', expression: ['thought', 'Considered the wait reasonable.', 'The wait was reasonable.'] }),
        ], [[4, terminal(achieved, undefined, completed)]]),
        caseFile('callback-requested', '04-12', '04-12T20:24', [
          step(2, 0, 'After choosing support I entered the callback queue.', [], { source: event, eventKind: 'queueEntered', action: 'Entered the callback queue after choosing support.' }),
          step(3, 14, 'I selected the option to receive a callback instead of holding.', ['neutral', 'medium', 'medium'], { eventKind: 'callbackRequested', action: 'Request a callback instead of remaining on hold.' }),
          step(4, 36, 'Support returned the call and verified the card shipment.', ['neutral', 'low', 'medium'], { eventKind: 'callbackCompleted', contact: 1 }),
          step(5, 41, 'I got the shipment status and ended the callback.', ['positive', 'medium', 'medium'], { contact: 1, milestone: true, action: 'End the callback after getting the shipment status.', objective: 'Get the card shipment status.', result: 'succeeded' }),
        ], [[4, terminal(achieved, undefined, completed, used)]]),
        caseFile('left-queue', '04-23', '04-23T17:39', [
          step(1, 0, 'I called to dispute a duplicate entry.', ['neutral', 'low', 'high'], { objective: 'Dispute the duplicate entry.', action: 'Call to dispute the duplicate entry.' }),
          step(2, 2, 'The support queue announced a longer wait than expected.', ['negative', 'medium', 'high'], { eventKind: 'queueEntered', expression: ['expectation', 'Expected a shorter wait than the one announced.', 'a longer wait than expected'] }),
          step(3, 27, 'I hung up before an agent answered. I did not get the duplicate entry reviewed.', ['negative', 'high', 'high'], { eventKind: 'queueAbandoned', action: 'Hang up before reaching an agent.', result: 'failed' }),
        ], [[3, terminal(missed, unresolved, abandoned)]]),
        caseFile('brief-chat', '05-02', '05-02T18:03', [
          step(1, 0, 'I opened chat to check whether the office would be open.', ['neutral', 'low', 'low'], { channel: chat, objective: 'Find out whether the office would be open.', action: 'Opened chat to ask about office hours.' }),
          step(2, 1, 'Chat showed one person ahead of me.', ['neutral', 'low', 'low'], { channel: chat, eventKind: 'queueEntered' }),
          step(4, 3, 'An agent connected and supplied the office hours.', ['positive', 'low', 'low'], { channel: chat, contact: 1 }),
          step(5, 4, 'I had the hours I needed and ended the chat.', ['positive', 'low', 'low'], { channel: chat, contact: 1, action: 'Ended the chat after getting the hours.', result: 'succeeded' }),
        ], [[4, terminal(achieved, undefined, completed)]]),
        caseFile('department-transfer', '05-05', '05-05T15:30', [
          step(2, 0, 'I joined the phone queue to get the status of a disputed transfer.', ['neutral', 'low', 'high'], { eventKind: 'queueEntered', objective: 'Get the status of a disputed transfer.', action: 'Joined the phone queue.' }),
          step(3, 23, 'I waited on hold before the first person picked up.', ['negative', 'medium', 'high'], { action: 'Waited on hold until someone picked up.' }),
          step(4, 25, 'The first agent transferred my call to the disputes team.', ['neutral', 'medium', 'high'], { contact: 1, handoff: [phone, 4] }),
          step(4, 34, 'The disputes agent answered on the same call and reviewed the claim.', ['neutral', 'high', 'high'], { contact: 1 }),
          step(5, 40, 'The agent gave me the claim status. I ended the call while the claim itself was still unresolved.', ['neutral', 'high', 'high'], { contact: 1, result: 'succeeded' }),
        ], [[5, terminal(achieved, unresolved, completed)]]),
        caseFile('two-contacts', '05-17', '05-17T20:07', [
          step(2, 0, 'I joined the support queue to ask about a missing deposit.', ['neutral', 'low', 'high'], { eventKind: 'queueEntered', objective: 'Find out about a missing deposit.', action: 'Joined the support queue.' }),
          step(4, 15, 'The first agent answered, but the call dropped before I had an answer.', ['negative', 'medium', 'high'], { contact: 1, result: 'failed' }),
          step(2, 29, 'I called again and heard the queue announcement a second time.', ['negative', 'high', 'high'], { eventKind: 'queueEntered', action: 'Called back after the first call dropped.' }),
          step(4, 48, 'A second agent picked up on the new call and found the missing deposit.', ['positive', 'high', 'high'], { contact: 2 }),
          step(5, 56, 'The agent showed me that the deposit was posted, and I ended the second call.', ['positive', 'high', 'high'], { contact: 2, action: 'Ended the second call after the deposit was confirmed.', result: 'succeeded' }),
        ], [[5, terminal(achieved, resolved, completed)]]),
        caseFile('missing-opening', '06-01', '05-31T19:26', [
          step(3, 0, 'I remember asking for a callback, but I did not record when I entered the queue.', ['neutral', 'low', 'medium'], { eventKind: 'callbackRequested', untimed: true, sequence: 3, action: 'Recalled requesting a callback.' }),
          step(4, 70, 'An agent returned my call and confirmed the withdrawal limit.', ['positive', 'low', 'medium'], { contact: 1, eventKind: 'callbackCompleted' }),
          step(5, 75, 'I had the limit I called for and we ended the conversation.', ['positive', 'low', 'medium'], { contact: 1, objective: 'Confirm the withdrawal limit.', result: 'succeeded' }),
        ], [[3, terminal(achieved, undefined, completed, used)]], { noStart: true, coverage: { path: 'partial', handoffs: 'unknown' } }),
        caseFile('expected-short-wait', '06-03', '06-03T17:43', [
          step(1, 0, 'I expected to speak with someone before my break ended.', ['neutral', 'low', 'low'], { expression: ['expectation', 'Expected to reach an agent before break ended.', 'I expected to speak with someone before my break ended.'] }),
          step(2, 1, 'I entered the queue and heard the same recorded message repeatedly.', ['negative', 'medium', 'low'], { eventKind: 'queueEntered', action: 'Entered the queue.' }),
          step(3, 24, 'I was frustrated that I had to hang up without hearing from anyone.', ['negative', 'high', 'low'], { eventKind: 'queueAbandoned', expression: ['emotion', 'Frustration', 'I was frustrated'] }),
        ], [[3, terminal(missed, undefined, abandoned)]]),
        caseFile('unresolved-chat', '06-13', '06-13T18:21', [
          step(1, 0, 'I opened the help chat to check why a replacement had not shipped.', ['neutral', 'low', 'medium'], { channel: chat, objective: 'Find out why a replacement had not shipped.', action: 'Opened a help chat.' }),
          step(2, 2, 'The chat acknowledged the queue request.', [], { channel: chat, source: event, eventKind: 'queueEntered' }),
          step(4, 19, 'The agent eventually joined but could not confirm the shipment.', ['negative', 'medium', 'medium'], { channel: chat, contact: 1, result: 'failed' }),
          step(5, 28, 'The agent left the case open. I still do not have a shipment date.', ['neutral', 'medium', 'medium'], { channel: chat, contact: 1 }),
        ], [[4, open(unresolved, missed)]]),
        caseFile('queue-timing-disagreement', '06-22', '06-22T15:19', [
          step(2, 0, 'Queue trace: call entered the queue after the opening menu.', [], { source: event, eventKind: 'queueEntered' }),
          step(3, 9, 'I thought I spent half an hour in the queue.', ['negative', 'medium', 'low'], { expression: ['thought', 'The member estimated a half-hour queue.', 'I thought I spent half an hour in the queue.'] }),
          step(4, 12, 'Queue observation: this synthetic trace recorded 12 minutes from queue entry to pickup. Time in the opening menu is unavailable.', [], { source: diagnostic, diagnosticStatus: 'verified', contact: 1, knownDelay: 30 }),
          step(5, 18, 'I got the hours I needed from the agent and ended the call.', ['positive', 'medium', 'low'], { contact: 1, action: 'Ended the call after getting the hours.', result: 'succeeded' }),
        ], [[4, terminal(achieved, undefined, completed)]]),
        caseFile('callback-after-boundary', '07-02', '07-02T22:52', [
          step(1, 0, 'I called to find out whether the replacement was ready.', ['neutral', 'low', 'medium'], { objective: 'Confirm whether the replacement was ready.' }),
          step(2, 1, 'The phone menu added the call to the queue.', [], { source: event, eventKind: 'queueEntered' }),
          step(3, 17, 'I requested a callback. The confirmation said my support request was still open.', ['neutral', 'medium', 'medium'], { eventKind: 'callbackRequested', action: 'Requested a callback.', result: 'pending' }),
          step(4, 93, 'Support called back after midnight UTC and confirmed it was ready. I closed the call.', ['positive', 'low', 'medium'], { contact: 1, eventKind: 'callbackCompleted', knownDelay: 600, action: 'Ended the call after the callback confirmed readiness.', result: 'succeeded' }),
        ], [[3, open()], [4, terminal(achieved, undefined, completed, used)]]),
        caseFile('long-wait-resolved', '07-08', '07-08T21:05', [
          step(1, 0, 'I needed to know why a deposit was held and called support.', ['neutral', 'low', 'high'], { objective: 'Find out why the deposit was held.', action: 'Call to ask about the deposit hold.' }),
          step(2, 1, 'The message said my call was in the general queue.', ['neutral', 'low', 'high'], { eventKind: 'queueEntered' }),
          step(3, 29, 'I stayed in the queue well past the first estimate.', ['negative', 'high', 'high'], { action: 'Stayed in the queue past the initial estimate.' }),
          step(4, 44, 'The agent picked up and verified the deposit status.', ['neutral', 'high', 'high'], { contact: 1 }),
          step(5, 52, 'The agent corrected the deposit status. I verified it and ended the call.', ['positive', 'high', 'high'], { contact: 1, action: 'Verified the corrected deposit status and ended the call.', result: 'succeeded' }),
        ], [[5, terminal(achieved, resolved, completed)]]),
        caseFile('direct-service', '07-16', '07-16T15:22', [
          step(1, 0, 'I called to get the correct mailing address for a form.', ['neutral', 'low', 'low'], { objective: 'Get the correct mailing address for a form.', action: 'Called to ask for the mailing address.' }),
          step(4, 1, 'Someone picked up immediately and read back the address.', ['positive', 'low', 'low'], { contact: 1 }),
          step(5, 3, 'I wrote down the address and ended the call.', ['positive', 'low', 'low'], { contact: 1, action: 'Wrote down the address and ended the call.', result: 'succeeded' }),
        ], [[3, terminal(achieved, undefined, completed)]]),
        caseFile('reopened-support', '07-24', '07-23T19:02', [
          step(2, 0, 'I entered the queue to confirm that a pending correction had posted.', ['neutral', 'medium', 'high'], { eventKind: 'queueEntered', objective: 'Confirm whether a pending correction had posted.', action: 'Entered the support queue.' }),
          step(4, 25, 'The first agent told me the correction would show in my account.', ['neutral', 'high', 'high'], { contact: 1 }),
          step(5, 34, 'I saw the correction post while we were on the phone and agreed to close the case.', ['positive', 'medium', 'high'], { contact: 1, action: 'Checked that the correction posted and agreed to close the case.', result: 'succeeded' }),
          step(4, 1530, 'I contacted support again after the amount returned to its previous value.', ['negative', 'high', 'high'], { contact: 2, action: 'Contacted support again after the amount reverted.' }),
          step(5, 1544, 'The second agent reopened the case because the correction had not held.', ['neutral', 'high', 'high'], { contact: 2, eventKind: 'caseReopened' }),
        ], [[3, terminal(achieved, resolved, completed)], [5, { ...open(unresolved), exitDisposition: unknown }]]),
        caseFile('chat-to-phone', '08-01', '07-31T20:46', [
          step(2, 0, 'I joined the chat queue to investigate a missing refund.', ['neutral', 'low', 'medium'], { channel: chat, eventKind: 'queueEntered', objective: 'Investigate a missing refund.', action: 'Joined the chat queue.' }),
          step(4, 18, 'A chat agent routed my case to the phone team, which agreed to call.', ['neutral', 'medium', 'medium'], { channel: chat, contact: 1, handoff: [phone, 3] }),
          step(4, 72, 'The receiving phone agent reached me to review the refund.', ['neutral', 'medium', 'medium'], { contact: 2, eventKind: 'callbackCompleted' }),
          step(5, 85, 'I got the status but the refund was still missing. The agent closed the request for information.', ['neutral', 'medium', 'medium'], { contact: 2, result: 'succeeded' }),
        ], [[4, terminal(achieved, unresolved, completed)]]),
        caseFile('no-confirmed-end', '08-07', '08-07T18:46', [
          step(2, 0, 'I remember selecting the support queue after the menu.', ['neutral', 'low', 'low'], { eventKind: 'queueEntered', action: 'Recalled selecting the support queue after the menu.' }),
          step(undefined, 27, 'There was a pause in the call. I do not know whether anyone answered after that.', [], { untimed: true, sequence: 3, result: 'unknown', expression: ['thought', 'Did not know whether anyone answered after the pause.', 'I do not know whether anyone answered after that'] }),
        ], [], { noStart: true, coverage: { path: 'partial', assistedContacts: 'unknown', handoffs: 'unknown' } }),
        caseFile('wait-relief', '08-16', '08-16T16:39', [
          step(2, 0, 'I waited in the queue to check a time-sensitive payment.', ['neutral', 'medium', 'high'], { eventKind: 'queueEntered', objective: 'Check a time-sensitive payment.', action: 'Waited in the queue.' }),
          step(3, 19, 'I stayed on hold because I needed confirmation that day.', ['negative', 'medium', 'high'], { action: 'Stayed on hold to get confirmation that day.' }),
          step(4, 23, 'The agent found the payment while I was on the phone.', ['neutral', 'high', 'high'], { contact: 1 }),
          step(5, 27, 'I felt relieved once the agent confirmed it was on time. Then I ended the call.', ['positive', 'high', 'high'], { contact: 1, expression: ['emotion', 'Relief', 'I felt relieved'], action: 'Ended the call after the agent confirmed the payment was on time.', result: 'succeeded' }),
        ], [[4, terminal(achieved, undefined, completed)]]),
        caseFile('leave-chat', '08-24', '08-24T17:37', [
          step(1, 0, 'I started a chat to ask how to stop a duplicate payment.', ['neutral', 'low', 'high'], { channel: chat, objective: 'Find out how to stop a duplicate payment.', action: 'Started a chat about the duplicate payment.' }),
          step(2, 1, 'Chat showed me in the queue with no agent assigned.', ['neutral', 'low', 'high'], { channel: chat, eventKind: 'queueEntered' }),
          step(3, 18, 'I deliberately left the chat queue before anyone joined and did not get help stopping the payment.', ['negative', 'medium', 'high'], { channel: chat, eventKind: 'queueAbandoned', action: 'Left the chat queue before an agent joined.', result: 'failed' }),
        ], [[3, terminal(missed, unresolved, abandoned)]]),
        caseFile('same-channel-routing', '09-02', '09-02T14:35', [
          step(2, 0, 'The phone system queued my request about a hold.', [], { source: event, eventKind: 'queueEntered' }),
          step(4, 7, 'The agent put me through to the deposits desk without ending the call.', ['neutral', 'medium', 'medium'], { contact: 1, handoff: [phone, 3] }),
          step(4, 11, 'The deposits desk accepted the transferred call and confirmed the hold release.', ['positive', 'medium', 'medium'], { contact: 1 }),
          step(5, 16, 'I saw that the hold had lifted and ended the conversation.', ['positive', 'medium', 'medium'], { contact: 1, action: 'Checked that the hold lifted and ended the call.', result: 'succeeded' }),
        ], [[4, terminal(achieved, resolved, completed)]]),
        caseFile('callback-only-partial', '09-06', '09-06T19:11', [
          step(2, 0, 'I had joined the queue to get the address updated and confirmed in writing.', ['neutral', 'medium', 'medium'], { eventKind: 'queueEntered', objective: 'Update the address and receive written confirmation.', action: 'Joined the queue for the address update.' }),
          step(3, 13, 'I opted for the queued callback rather than staying on hold.', ['neutral', 'medium', 'medium'], { eventKind: 'callbackRequested', action: 'Selected a callback instead of staying on hold.' }),
          step(4, 65, 'An agent called me back and updated the address.', ['positive', 'medium', 'medium'], { contact: 1, eventKind: 'callbackCompleted' }),
          step(5, 71, 'I agreed to close the call. I got the address change but not written confirmation.', ['neutral', 'medium', 'medium'], { contact: 1, result: 'partial' }),
        ], [[4, terminal(partial, undefined, completed, used)]]),
        caseFile('callback-late-record', '09-11', '09-10T23:15', [
          step(1, 0, 'I called for a reference number before I put the paperwork away.', ['neutral', 'low', 'medium'], { objective: 'Get a reference number.', action: 'Called to request a reference number.' }),
          step(2, 2, 'The queue menu accepted my support request.', [], { source: event, eventKind: 'queueEntered' }),
          step(3, 21, 'I requested a callback and the request remained open.', ['neutral', 'medium', 'medium'], { eventKind: 'callbackRequested', action: 'Requested a callback.', result: 'pending' }),
          step(4, 83, 'The agent called back with the number. I wrote it down and ended the call.', ['positive', 'medium', 'medium'], { contact: 1, eventKind: 'callbackCompleted', knownDelay: 2880, action: 'Wrote down the number from the callback.', result: 'succeeded' }),
        ], [[3, open()], [4, terminal(achieved, undefined, completed, used)]]),
        caseFile('repeat-contact-open', '09-18', '09-18T18:40', [
          step(2, 0, 'I queued by phone because the refund date was still missing.', ['neutral', 'medium', 'high'], { eventKind: 'queueEntered', objective: 'Find out the refund date.', action: 'Queued by phone about the missing refund date.' }),
          step(4, 15, 'The first agent answered and could not see a refund date.', ['negative', 'medium', 'high'], { contact: 1 }),
          step(2, 58, 'I joined a new chat queue later to ask about the same refund.', ['neutral', 'high', 'high'], { channel: chat, eventKind: 'queueEntered', action: 'Joined a new chat queue about the same refund.' }),
          step(4, 81, 'A chat agent helped me check again, but there was still no date and the case stayed open.', ['neutral', 'high', 'high'], { channel: chat, contact: 2, result: 'pending' }),
        ], [[4, open(unresolved, missed)]]),
        caseFile('callback-not-yet', '09-27', '09-27T21:52', [
          step(1, 0, 'I called to ask why the scheduled payment was missing.', ['neutral', 'low', 'high'], { objective: 'Find out why the scheduled payment was missing.', action: 'Called about the scheduled payment.' }),
          step(2, 3, 'I entered the support queue.', [], { source: event, eventKind: 'queueEntered', action: 'Entered the support queue.' }),
          step(3, 18, 'I asked for a callback. At follow-up, the request was still open and no one had called.', ['neutral', 'medium', 'high'], { eventKind: 'callbackRequested', action: 'Asked for a callback.', result: 'pending' }),
        ], [[3, open(unresolved)]]),
        caseFile('month-end-queue', '09-30', '09-30T23:15', [
          step(1, 0, 'I called about a fee I could not explain.', ['neutral', 'low', 'medium'], { objective: 'Get an explanation for a fee.', action: 'Called about the unexplained fee.' }),
          step(2, 1, 'Queue trace: a scheduled callback option was offered after queue entry.', [], { source: event, eventKind: 'queueEntered' }),
          step(3, 35, 'I confirmed a callback for the next business day. The queue record still has the request open at cutoff.', ['neutral', 'medium', 'medium'], { eventKind: 'callbackRequested', action: 'Confirmed a callback for the next business day.', result: 'pending' }),
        ], [[3, open(unknown)]], { observeToCutoff: true }),
      ],
    },
  ];

  // Independently authored synthetic notes, attached to the interaction at which
  // each expression was made. The anchor supplies occurrence and availability.
  const supplementalFeedback = [
    ['login-failure-repeat-rejection-3', 'thought', 'Thought a typing error might explain the rejection.',
      'I thought I might have typed something wrong, so I checked the spelling before trying again.'],
    ['login-failure-last-day-follow-up-3', 'concern', 'Worried the lockout would continue while the case was open.',
      'I was worried I would stay locked out while the chat case was open.'],
    ['login-failure-statement-by-phone-2', 'expectation', 'Expected the sign-in form to explain the rejection.',
      'I expected the page to tell me what to correct when it sent me back to sign-in.'],
    ['login-failure-july-boundary-4', 'emotion', 'Relief',
      'I felt relieved when I could sign in again and update my number.'],
    ['password-reset-failure-late-mail-3', 'thought', 'Thought the reset email might still be on its way.',
      'I thought the reset email might still be on its way when I checked the empty inbox.'],
    ['password-reset-failure-unresolved-follow-up-3', 'concern', 'Worried the second request would also leave them without a usable message.',
      'I was worried the second request would also leave me without a usable reset message.'],
    ['password-reset-failure-recovery-handoff-2', 'expectation', 'Expected the phone specialist to continue the recovery.',
      'When chat transferred the case, I expected the phone specialist to help me continue the recovery.'],
    ['password-reset-failure-follow-up-next-day-4', 'emotion', 'Relief',
      'I felt relieved when I could finish the password change during the callback.'],
    ['card-decline-no-diagnostic-cause-2', 'thought', 'Thought the available balance was enough for the charge.',
      'I thought the available balance I had just checked was enough for that charge.'],
    ['card-decline-cash-original-unverified-3', 'concern', 'Worried the same card might be declined on a future purchase.',
      'I was worried the same card might be declined the next time I used it.'],
    ['card-decline-card-test-needed-2', 'expectation', 'Expected a new test to show whether the card would work.',
      'I expected the next test to show whether the card would go through after the verification.'],
    ['card-decline-left-checkout-4', 'emotion', 'Disappointment',
      'I was disappointed to leave the store without the groceries.'],
    ['transfer-recipient-setup-failure-quick-alternate-3', 'thought', 'Thought the other service was the practical way to pay that evening.',
      'I thought using the other service was the practical way to make the payment that evening.'],
    ['transfer-recipient-setup-failure-recipient-still-pending-3', 'concern', 'Worried the open setup issue would delay the payment.',
      'I was worried that being unable to add the recipient would delay the payment.'],
    ['transfer-recipient-setup-failure-clear-example-expectation-3', 'expectation', 'Expected the warning to name the field that needed correction.',
      'I expected the warning to tell me which field I needed to correct.'],
    ['transfer-recipient-setup-failure-stage-first-then-back-3', 'emotion', 'Relief',
      'I felt relieved when the recipient saved on the second try.'],
    ['service-wait-time-long-wait-resolved-3', 'thought', 'Thought staying in the queue was worth it to ask about the deposit.',
      'I thought it was worth staying in the queue to ask about the deposit.'],
    ['service-wait-time-callback-not-yet-3', 'concern', 'Worried the callback would stay pending.',
      'I was worried the callback would stay pending and I would still have no answer about the payment.'],
    ['service-wait-time-callback-only-partial-4', 'expectation', 'Expected written confirmation along with the address change.',
      'I expected written confirmation along with the address change.'],
    ['service-wait-time-left-queue-3', 'emotion', 'Frustration',
      'I felt frustrated when I had to hang up before anyone answered.'],
  ];

  const atMinute = (clock, minute) =>
    new Date(Date.parse(clock) + minute * 60_000).toISOString().replace('.000Z', 'Z');
  const ref = recordId => ({ datasetNamespace, recordId });
  const cite = (record, quote) => {
    const start = record.text.indexOf(quote);
    if (start < 0) throw new Error(`Authored passage missing from ${record.recordId}`);
    return { ...ref(record.recordId), span: { start, end: start + quote.length, quote } };
  };

  const definitions = [];
  const episodes = [];
  const interactions = [];
  const evidenceRecords = [];
  for (const group of groups) {
    const journeyId = `journey-${group.key}`;
    const referenceStages = group.stages.map(([name, description, completionCriterion], index) => ({
      stageId: `${group.key}-s${index + 1}`, name, description, referenceOrder: index + 1,
      ...(completionCriterion ? { completionCriterion } : {}),
    }));
    definitions.push({
      journeyId, painPointId: group.key, mainExperienceId: `demo-${group.key}`,
      name: group.name, experienceDomain: group.domain, classificationStatus: group.status,
      referenceStages, qualification: {
        minEpisodes: 3, minObservedStages: 2, minValidLabelsPerStage: 3, minDistinctEpisodesPerSentimentStage: 2,
      }, capabilities: group.capabilities,
    });

    for (const story of group.cases) {
      const episodeId = `JCASE2-${group.key}-${story.key}`;
      const evidenceFor = [];
      const caseInteractions = [];
      let sequence = 0;
      for (const [index, observation] of story.steps.entries()) {
        sequence = observation.sequence ?? sequence + 1;
        const interactionId = `JINT2-${group.key}-${story.key}-${sequence}`;
        const availableAt = atMinute(story.clock, observation.minute + (observation.knownDelay ?? 0));
        // If the dated feedback followed the last event, that final note is
        // available on the feedback day even though the event happened earlier.
        const knownAt = index === story.steps.length - 1 && availableAt.slice(0, 10) < story.feedbackDate
          ? `${story.feedbackDate}T14:00:00Z` : availableAt;
        const sourceType = observation.source ?? comment;
        const record = {
          recordId: `JDEMO2-${group.key}-${story.key}-${sequence}`, datasetNamespace, episodeId,
          sourceType, sourceLabel: {
            syntheticFeedback: 'Authored synthetic member feedback',
            syntheticEvent: 'Authored synthetic service event',
            syntheticDiagnostic: 'Authored synthetic diagnostic observation',
          }[sourceType], knownAt, text: observation.text, provenance,
        };
        if (observation.diagnosticStatus) record.diagnosticStatus = observation.diagnosticStatus;
        if (observation.eventKind) record.eventKind = observation.eventKind;
        if (observation.handoff) record.eventKind = 'handoffRecorded';
        evidenceFor.push(record);
        const evidenceRefs = [ref(record.recordId)];
        const interaction = { interactionId, episodeId, sequence, knownAt, provenance, evidenceRefs,
          feedbackRefs: sourceType === comment ? evidenceRefs : [] };
        if (observation.stage !== undefined) interaction.stageId = referenceStages[observation.stage - 1].stageId;
        if (!observation.untimed) interaction.occurredAt = atMinute(story.clock, observation.minute);
        if (observation.stage !== undefined || observation.channel) interaction.touchpoint = observation.channel ?? group.channel;
        for (const [index, field] of ['sentiment', 'effort', 'priority'].entries()) {
          if (observation.ratings[index]) interaction[field] = observation.ratings[index];
        }
        if (observation.action) interaction.memberAction = { summary: observation.action, evidenceRefs };
        const expressions = observation.expression ? [observation.expression] : [];
        expressions.push(...(observation.additionalExpressions ?? []));
        if (expressions.length) {
          interaction.expressions = expressions.map(([kind, summary, quote]) => ({
            kind, summary, evidenceRefs: [cite(record, quote)],
          }));
        }
        if (observation.attempt) {
          interaction.attempt = { taskKey: group.task, ordinal: observation.attempt, evidenceRefs };
        }
        if (observation.contact) {
          interaction.assistedContactId = `${episodeId}-contact-${observation.contact}`;
        }
        if (observation.milestone) {
          interaction.stageMilestone = { value: 'stageCompleted', evidenceRefs };
        }
        if (observation.result) interaction.interactionOutcome = { value: observation.result, evidenceRefs };
        if (observation.eventKind) interaction.event = { kind: observation.eventKind, evidenceRefs };
        caseInteractions.push(interaction);
      }

      for (const [index, observation] of story.steps.entries()) {
        if (!observation.handoff) continue;
        const interaction = caseInteractions[index];
        const [toTouchpoint, targetRow] = observation.handoff;
        interaction.handoff = {
          handoffId: `${interaction.interactionId}-handoff`, fromTouchpoint: interaction.touchpoint,
          toTouchpoint, targetInteractionId: caseInteractions[targetRow - 1].interactionId,
          evidenceRefs: interaction.evidenceRefs,
        };
      }

      const outcomeAssertions = [];
      let closedAt;
      for (const [row, dimensions] of story.outcomes) {
        const interaction = caseInteractions[row - 1];
        // The assertion cites its anchor and the evidence available from the
        // episode up to that point. Earlier records can establish an objective
        // or a workaround mentioned only once in the path.
        const evidenceRefs = evidenceFor.slice(0, row)
          .filter(record => Date.parse(record.knownAt) <= Date.parse(interaction.knownAt))
          .map(record => ref(record.recordId));
        for (const [dimension, value] of Object.entries(dimensions)) {
          if (value === undefined) continue;
          const assertion = {
            assertionId: `${interaction.interactionId}-${dimension}`, dimension, value,
            interactionId: interaction.interactionId, knownAt: interaction.knownAt, evidenceRefs,
          };
          if (interaction.occurredAt) assertion.occurredAt = interaction.occurredAt;
          outcomeAssertions.push(assertion);
        }
        if (dimensions.closureState === 'closed') closedAt = interaction.occurredAt;
        if (dimensions.closureState === 'open') closedAt = undefined;
      }

      const observedThroughAt = story.observeToCutoff ? fixtureCutoffAt
        : evidenceFor.map(record => record.knownAt).sort().at(-1);
      const episode = {
        episodeId, journeyId, provenance, feedbackDate: story.feedbackDate, observedThroughAt,
        outcomeAssertions, evidenceRefs: evidenceFor.map(record => ref(record.recordId)),
        coverage: {
          path: 'complete', attempts: group.task ? 'complete' : 'notApplicable',
          assistedContacts: 'complete', handoffs: 'complete', ...story.coverage,
        },
      };
      if (!story.noStart && story.steps[0].stage === 1) episode.startedAt = story.clock;
      if (closedAt) episode.closedAt = closedAt;
      const objectiveIndex = story.steps.findIndex(observation => observation.objective);
      if (objectiveIndex >= 0) {
        episode.objective = { summary: story.steps[objectiveIndex].objective, evidenceRefs: [ref(evidenceFor[objectiveIndex].recordId)] };
      }
      const expectations = caseInteractions.flatMap(interaction =>
        (interaction.expressions ?? []).filter(expression => expression.kind === 'expectation')
          .map(({ summary, evidenceRefs }) => ({ summary, evidenceRefs })));
      if (expectations.length) episode.expectations = expectations;

      episodes.push(episode);
      interactions.push(...caseInteractions);
      evidenceRecords.push(...evidenceFor);
    }
  }

  const interactionById = new Map(interactions.map(row => [row.interactionId, row]));
  const episodeById = new Map(episodes.map(row => [row.episodeId, row]));
  for (const [anchor, kind, summary, text] of supplementalFeedback) {
    const interaction = interactionById.get(`JINT2-${anchor}`);
    if (!interaction?.occurredAt) throw new Error(`Timed supplemental evidence anchor missing: ${anchor}`);
    const { episodeId, knownAt } = interaction;
    const recordId = `JDEMO2-supplemental-${anchor}-${kind}`;
    const record = {
      recordId, datasetNamespace, episodeId, sourceType: comment,
      sourceLabel: 'Supplemental member feedback · Synthetic', knownAt, text, provenance,
    };
    // The note supports the expression only. Keep interaction evidence, ratings,
    // outcome assertions, and existing journey-wide expectations intact.
    interaction.expressions ??= [];
    interaction.expressions.push({ kind, summary, evidenceRefs: [cite(record, text)] });
    episodeById.get(episodeId).evidenceRefs.push(ref(recordId));
    evidenceRecords.push(record);
  }

  window.FEEDBACK_JOURNEY_PROVENANCE_V2 = {
    schemaVersion: 2, fixtureVersion: provenance.fixtureVersion, datasetNamespace, fixtureCutoffAt,
    provenance, definitions, episodes, interactions, evidenceRecords,
  };
})();
