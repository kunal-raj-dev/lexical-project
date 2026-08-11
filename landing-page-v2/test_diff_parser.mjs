import { parseUnifiedDiff } from './src/utils/diffParser.ts';
import assert from 'node:assert';

console.log('--- Running diffParser Unit Tests ---');

// TEST 1: Simple Addition
{
  const diff = `--- a/app.tsx
+++ b/app.tsx
@@ -1,2 +1,3 @@
 const a = 1;
+const b = 2;
 const c = 3;`;
  const result = parseUnifiedDiff(diff);
  assert.strictEqual(result.stats.additions, 1);
  assert.strictEqual(result.stats.deletions, 0);
  assert.strictEqual(result.hunks.length, 1);
  assert.strictEqual(result.hunks[0].lines.length, 3);
  assert.strictEqual(result.hunks[0].lines[1].type, 'addition');
  assert.strictEqual(result.hunks[0].lines[1].newLineNumber, 2);
  console.log('✓ TEST 1: Simple addition passed');
}

// TEST 2: Simple Deletion
{
  const diff = `--- a/app.tsx
+++ b/app.tsx
@@ -1,3 +1,2 @@
 const a = 1;
-const b = 2;
 const c = 3;`;
  const result = parseUnifiedDiff(diff);
  assert.strictEqual(result.stats.additions, 0);
  assert.strictEqual(result.stats.deletions, 1);
  assert.strictEqual(result.hunks[0].lines[1].type, 'deletion');
  assert.strictEqual(result.hunks[0].lines[1].oldLineNumber, 2);
  console.log('✓ TEST 2: Simple deletion passed');
}

// TEST 3: Mixed Addition / Deletion
{
  const diff = `--- a/ProductCard.tsx
+++ b/ProductCard.tsx
@@ -14,3 +14,3 @@
 <div className="card">
-  <img src="/hero.png" />
+  <img src="/hero.png" alt="Product Hero" />
 </div>`;
  const result = parseUnifiedDiff(diff);
  assert.strictEqual(result.stats.additions, 1);
  assert.strictEqual(result.stats.deletions, 1);
  assert.strictEqual(result.hunks[0].sideBySidePairs.length, 3);
  assert.strictEqual(result.hunks[0].sideBySidePairs[1].left?.content, '  <img src="/hero.png" />');
  assert.strictEqual(result.hunks[0].sideBySidePairs[1].right?.content, '  <img src="/hero.png" alt="Product Hero" />');
  console.log('✓ TEST 3: Mixed addition/deletion passed');
}

// TEST 4: Context Lines
{
  const diff = `--- a/index.ts
+++ b/index.ts
@@ -10,4 +10,4 @@
  line 10
  line 11
- line 12 old
+ line 12 new
  line 13`;
  const result = parseUnifiedDiff(diff);
  assert.strictEqual(result.hunks[0].lines[0].type, 'context');
  assert.strictEqual(result.hunks[0].lines[0].oldLineNumber, 10);
  assert.strictEqual(result.hunks[0].lines[0].newLineNumber, 10);
  console.log('✓ TEST 4: Context lines passed');
}

// TEST 5: Line Numbers Accuracy
{
  const diff = `@@ -50,3 +60,4 @@
 ctx1
-del1
+add1
+add2
 ctx2`;
  const result = parseUnifiedDiff(diff);
  assert.strictEqual(result.hunks[0].lines[0].oldLineNumber, 50);
  assert.strictEqual(result.hunks[0].lines[0].newLineNumber, 60);
  assert.strictEqual(result.hunks[0].lines[1].oldLineNumber, 51);
  assert.strictEqual(result.hunks[0].lines[2].newLineNumber, 61);
  assert.strictEqual(result.hunks[0].lines[3].newLineNumber, 62);
  console.log('✓ TEST 5: Line numbers accuracy passed');
}

// TEST 6: Empty Diff
{
  const result = parseUnifiedDiff('');
  assert.strictEqual(result.hunks.length, 0);
  assert.strictEqual(result.isMalformed, false);
  console.log('✓ TEST 6: Empty diff passed');
}

// TEST 7: Malformed Diff
{
  const result = parseUnifiedDiff('some random text without hunks');
  assert.strictEqual(result.hunks.length, 0);
  assert.strictEqual(result.isMalformed, true);
  console.log('✓ TEST 7: Malformed diff passed');
}

// TEST 8: Multi-hunk Diff
{
  const diff = `--- a/file.ts
+++ b/file.ts
@@ -1,3 +1,4 @@
 line1
+line1.5
 line2
 line3
@@ -20,3 +21,2 @@
 line20
-line21
 line22`;
  const result = parseUnifiedDiff(diff);
  assert.strictEqual(result.hunks.length, 2);
  assert.strictEqual(result.hunks[0].oldStart, 1);
  assert.strictEqual(result.hunks[1].oldStart, 20);
  assert.strictEqual(result.stats.additions, 1);
  assert.strictEqual(result.stats.deletions, 1);
  console.log('✓ TEST 8: Multi-hunk diff passed');
}

console.log('\nALL 8 DIFF PARSER UNIT TESTS PASSED WITH 100% SUCCESS!');
