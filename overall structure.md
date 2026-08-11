# What You Should Do Next

Your landing page being complete is good, but it is only the **presentation layer**. Do not spend more time polishing it now. Your next target should be a complete vertical slice:

> **Enter URL → run real audit → receive real findings → display them in the dashboard.**

Do not start with AI fixes, PDF reports, or animations. If the audit engine does not work, the product does not exist.

Lighthouse can provide baseline accessibility, SEO, and performance audits, while axe-core gives more direct structured accessibility findings. Playwright is suitable for loading pages, screenshots, DOM inspection, and controlled re-scans. [developer.chrome](https://developer.chrome.com/docs/lighthouse)

***

# Recommended Team Split

Assuming:

- **You** are stronger in backend, ML, APIs, or technical architecture.
- **Your friend** is stronger in frontend, UI, and presentation.

If your skills are reversed, exchange the roles.

## You: Audit Engine and Backend

You own the real technical core.

### Responsibilities

1. Set up the backend.
2. Build the URL validation and preflight check.
3. Launch Playwright.
4. Run Lighthouse.
5. Run axe-core.
6. Normalize the output.
7. Store scan results.
8. Build clustering logic.
9. Build the AI fix-generation endpoint.
10. Build browser patch simulation.
11. Prepare fallback demo data.

### Backend milestones

#### Milestone 1: URL validation

Implement:

- Only `http` and `https`.
- Reject localhost.
- Reject private IP ranges.
- Reject `file://`.
- Reject internal hostnames.
- Set request timeout.
- Limit redirects.
- Limit page size.

This is important because a public URL scanner can become an SSRF vulnerability if users can make your server request internal addresses.

#### Milestone 2: Real browser scan

Input:

```json
{
  "url": "https://example.com",
  "device": "desktop"
}
```

Output:

```json
{
  "scanId": "scan_123",
  "status": "completed",
  "scores": {
    "accessibility": 72,
    "seo": 81,
    "performance": 64
  },
  "findings": []
}
```

Start with one known test page. Do not test against ten random websites first.

#### Milestone 3: Normalized findings

Lighthouse and axe-core may report the same issue in different formats. Convert them into one common schema.

```ts
type Finding = {
  id: string;
  source: "axe" | "lighthouse" | "custom";
  category: "accessibility" | "seo" | "performance";
  ruleId: string;
  title: string;
  description: string;
  severity: "critical" | "serious" | "moderate" | "minor";
  selectors: string[];
  htmlSnippets: string[];
  helpUrl?: string;
  manualReviewRequired: boolean;
};
```

#### Milestone 4: Root-cause clustering

Start with deterministic grouping, not AI.

Group findings by:

```text
rule ID
+ normalized selector
+ class pattern
+ HTML structure
```

Example:

```text
12 buttons with missing accessible names
↓
1 cluster: repeated icon-button pattern
```

Your product’s strongest claim should be:

> “We reduce 12 repeated findings into one likely root-cause fix.”

Do not say “confirmed shared React component” unless you have source-code access.

#### Milestone 5: AI fix generation

Call the model once per cluster, not once per DOM element.

The model should receive:

- Rule ID.
- Severity.
- HTML snippet.
- Selector.
- Screenshot, if available.
- Explanation from axe or Lighthouse.
- Whether the output is URL-only or source-aware.

The model should return JSON:

```json
{
  "title": "Add an accessible name to icon buttons",
  "explanation": "Screen-reader users cannot identify these controls.",
  "suggestedBefore": "<button class=\"icon-btn\">...</button>",
  "suggestedAfter": "<button class=\"icon-btn\" aria-label=\"Open menu\">...</button>",
  "confidence": 0.88,
  "requiresManualReview": true,
  "validationSteps": [
    "Re-run the button-name audit",
    "Test keyboard focus",
    "Verify the label matches the button action"
  ]
}
```

Do not let the AI invent source-file paths or line numbers in URL-only mode.

***

## Your Friend: Frontend and Product Experience

Your friend owns the complete user journey.

### Responsibilities

1. Finish landing-page integration.
2. Build scan configuration.
3. Build loading and error states.
4. Build results dashboard.
5. Build findings list.
6. Build cluster view.
7. Build fix review page.
8. Build before/after screen.
9. Build report page.
10. Prepare the demo flow and visual storytelling.

### Frontend pages to build

#### Page 1: Landing page

Keep it simple:

- URL input.
- “Scan website” button.
- One sentence explaining the product.
- Sample URL button.
- Small disclaimer: automated scan, not full compliance certification.

Remove any button for repository mode if you are not implementing it.

#### Page 2: Scan configuration

For the MVP, include only:

- URL.
- Desktop/mobile selector.
- Accessibility toggle.
- SEO toggle.
- Performance toggle.

Do not add advanced options unless the core flow is working.

#### Page 3: Scan progress

Show real stages:

```text
Opening website
Rendering JavaScript content
Running accessibility checks
Checking SEO signals
Measuring performance
Grouping repeated issues
Preparing recommendations
```

Do not display fake percentages such as “87% complete” unless your backend actually reports progress.

#### Page 4: Results dashboard

Show:

- Accessibility score.
- SEO score.
- Performance score.
- Critical findings.
- Number of clusters.
- Number of affected elements.
- Top recommended action.

Use separate category scores. Avoid hiding everything inside one overall score.

#### Page 5: Cluster view

This is where your product should feel different from Lighthouse.

Instead of:

```text
Issue 1
Issue 2
Issue 3
Issue 4
```

Show:

```text
Repeated issue: icon-only buttons lack accessible names
Instances: 12
Likely root cause: shared button pattern
Impact: screen-reader users cannot identify controls
Recommended action: add accessible names consistently
```

#### Page 6: Fix review

Show:

- Before.
- Suggested after.
- Explanation.
- Confidence.
- Manual review warning.
- Approve.
- Reject.
- Copy fix.

Use `react-diff-viewer` first. Monaco is powerful but may take longer to integrate and style.

#### Page 7: Before/after proof

Show:

```text
Before
Accessibility: 48
Critical issues: 8

After simulated patch
Accessibility: 82
Critical issues: 3
```

Be explicit that this is a **sandbox simulation** if the real website has not been changed.

***

# Joint Work: Integration Contract

Before building separately, spend 30–45 minutes agreeing on the API contract. This prevents both of you from building incompatible assumptions.

## Suggested API endpoints

```text
POST /api/scans
GET  /api/scans/:scanId
GET  /api/scans/:scanId/findings
GET  /api/scans/:scanId/clusters
POST /api/clusters/:clusterId/generate-fix
POST /api/fixes/:fixId/simulate
GET  /api/scans/:scanId/comparison
GET  /api/scans/:scanId/report
```

## Scan creation request

```json
{
  "url": "https://example.com",
  "device": "desktop",
  "categories": [
    "accessibility",
    "seo",
    "performance"
  ]
}
```

## Scan response

```json
{
  "scanId": "scan_123",
  "status": "queued"
}
```

## Scan result response

```json
{
  "scanId": "scan_123",
  "status": "completed",
  "scores": {
    "accessibility": 68,
    "seo": 77,
    "performance": 59
  },
  "summary": {
    "totalFindings": 24,
    "critical": 4,
    "serious": 8,
    "moderate": 9,
    "minor": 3,
    "clusters": 7
  },
  "findings": [],
  "clusters": []
}
```

Use mock JSON initially so your friend can build the frontend while you build the real scanner. Then replace the mock service with the real API.

***

# Immediate Build Order

## Phase 1: First 4 hours

### You

- Create backend repository.
- Install Playwright, Lighthouse, axe-core.
- Build `POST /api/scans`.
- Validate URL safely.
- Run a scan against one known site.
- Save raw output locally.

### Your friend

- Connect the landing-page form.
- Create the scan-progress page.
- Create dashboard cards using mock data.
- Create loading, failure, timeout, and blocked-site screens.

### Joint checkpoint

By the end of this phase:

- The frontend can submit a URL.
- The backend receives it.
- A scan job starts.
- The frontend shows a real or mock status.

***

## Phase 2: Next 6–8 hours

### You

- Normalize Lighthouse and axe-core output.
- Return category scores.
- Return findings with selectors and HTML snippets.
- Add screenshots for at least selected findings.

### Your friend

- Replace mock dashboard data with real API data.
- Build severity filters.
- Build findings cards.
- Add issue detail drawer.

### Joint checkpoint

You should be able to demonstrate:

```text
URL entered
↓
Real scan runs
↓
Scores appear
↓
Findings appear
↓
User opens one issue
↓
User sees selector, HTML, severity, and explanation
```

Do not proceed to AI until this works reliably.

***

## Phase 3: Next 6–8 hours

### You

- Implement clustering.
- Create cluster API.
- Generate one AI recommendation per cluster.
- Add structured JSON validation for model responses.

### Your friend

- Build cluster view.
- Show instance count.
- Show likely root cause.
- Show evidence.
- Add “Generate fix” button.
- Add confidence badges.

### Joint checkpoint

Your demo should now communicate the product difference:

> “The scanner found 15 issues, but AccessiFix found that they represent only 4 repeated patterns.”

***

## Phase 4: Next 6–8 hours

### You

- Build DOM patch simulation.
- Apply selected fix in the controlled browser.
- Re-run the relevant audit rule.
- Return before/after results.

### Your friend

- Build fix review screen.
- Add approve/reject state.
- Build before/after comparison.
- Add resolved and remaining issue counts.

### Joint checkpoint

You should be able to show:

```text
One cluster selected
↓
AI suggests a fix
↓
User approves
↓
Patch applied in sandbox
↓
Audit re-runs
↓
Issue is resolved or marked unresolved
```

This is your strongest technical milestone.

***

# What Each Person Should Not Do

## You should not spend time on

- Building a multi-agent system.
- Supporting multiple LLM vendors.
- Training an accessibility model.
- Building a crawler.
- Building GitHub integration.
- Creating a desktop app.
- Building a custom scoring algorithm before raw results work.

## Your friend should not spend time on

- Decorative animations.
- Dark mode.
- Complex onboarding.
- User accounts.
- Billing.
- Settings pages.
- PDF design before the main flow works.

***

# Definition of Done for the MVP

Your MVP is good enough for the hackathon when it can do all of this:

- [ ] Accept a public URL.
- [ ] Reject unsafe or invalid URLs.
- [ ] Run a real browser audit.
- [ ] Produce accessibility, SEO, and performance results.
- [ ] Avoid duplicate Lighthouse/axe findings.
- [ ] Group repeated findings into clusters.
- [ ] Show evidence for each cluster.
- [ ] Generate one structured AI recommendation per cluster.
- [ ] Allow approve/reject.
- [ ] Apply a selected fix in a browser sandbox.
- [ ] Re-run the relevant audit.
- [ ] Show before/after results.
- [ ] Handle timeouts and blocked pages.
- [ ] Provide a backup demo site and backup recording.

If these are not complete, do not add GitHub, crawling, agents, or enterprise features.

***

# Recommended Demo Website Strategy

Do not depend on a random external website during the presentation. A live third-party website can change, block your scanner, or become unavailable.

Prepare:

1. **Your own deliberately imperfect demo website**.
2. A public backup website.
3. A recorded demo video.

Your own demo site should contain known issues:

- Missing image alt text.
- Icon-only buttons.
- Low-contrast text.
- Missing form labels.
- Missing page title or meta description.
- Large unoptimized image.
- Layout shift.
- Repeated card components with the same defect.

This allows you to demonstrate the root-cause clustering and before/after simulation reliably.

***

# Final Advice

Your next goal is not “finish the application.” Your next goal is:

> **Make one complete audit-to-proof journey work without pretending.**

The correct division is:

- **You:** real scanning, normalized data, clustering, AI, simulation.
- **Your friend:** pages, state management, results visualization, review flow, demo presentation.
- **Both together:** API contract, integration testing, demo website, pitch.

Do not polish the landing page further until the backend can return real audit data. A plain landing page connected to a real scanner is more valuable than a beautiful landing page connected to nothing.