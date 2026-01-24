<script>
	import { getGradeColor } from '$lib/utils/helperFunctions/draftAnalysis';
</script>

<style>
	.methodology {
		margin: 1em auto 2em;
		width: 95%;
		max-width: 800px;
		padding: 1.5em;
		background: var(--fff);
		border-radius: 8px;
		box-shadow: 0 2px 8px rgba(0,0,0,0.1);
	}

	.methodology h5 {
		margin: 0 0 1em;
		color: var(--g333);
		font-size: 1.1em;
	}

	.methodology h6 {
		margin: 1.5em 0 0.5em;
		color: var(--g444);
		font-size: 0.95em;
	}

	.methodology p {
		margin: 0.5em 0;
		color: var(--g555);
		font-size: 0.9em;
		line-height: 1.5;
	}

	.grade-scale {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin: 1em 0;
	}

	.grade-item {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 0.85em;
	}

	.grade-badge {
		display: inline-block;
		padding: 2px 8px;
		border-radius: 4px;
		font-weight: bold;
		font-size: 0.85em;
		color: white;
		text-shadow: 0 1px 1px rgba(0,0,0,0.2);
	}

	.example {
		background: var(--g50);
		padding: 1em;
		border-radius: 6px;
		margin: 1em 0;
		font-size: 0.85em;
	}

	.example-title {
		font-weight: 600;
		margin-bottom: 0.5em;
		color: var(--g444);
	}

	.note {
		font-style: italic;
		color: var(--g666);
		font-size: 0.85em;
		margin-top: 1em;
		padding-top: 1em;
		border-top: 1px solid var(--g200);
	}
</style>

<div class="methodology">
	<h5>How Draft Grades Work</h5>

	<p>
		Draft grades measure how well each pick performed based on <strong>current dynasty player values</strong>
		from FantasyCalc. Grades account for draft position — earlier picks are expected to yield more value.
	</p>

	<h6>Position-Weighted Expectations</h6>
	<p>
		In a linear draft, the 1.01 has first choice of all players, so they're expected to capture the
		largest share of the round's total value. Later picks have lower expectations, but the curve is
		flattened so late-round value isn't overrewarded.
	</p>

	<div class="example">
		<div class="example-title">Example: 10-Team League, Round 1</div>
		<p>If Round 1's total value is 50,000:</p>
		<ul>
			<li>Pick 1.01 expected: ~14% → 7,000 value</li>
			<li>Pick 1.05 expected: ~10% → 5,000 value</li>
			<li>Pick 1.10 expected: ~6% → 3,000 value</li>
		</ul>
		<p>A 6,000 value player is a <strong>B+</strong> at 1.10 but might be a <strong>C</strong> at 1.01.</p>
	</div>

	<h6>Grade Scale</h6>
	<p>Top grades require both outperformance AND hitting on a valuable player:</p>
	<div class="grade-scale">
		<div class="grade-item">
			<span class="grade-badge" style="background-color: {getGradeColor('A+')}">A+</span>
			<span>Elite (2k+ value) + 50%+ above expected</span>
		</div>
		<div class="grade-item">
			<span class="grade-badge" style="background-color: {getGradeColor('A')}">A</span>
			<span>Special (1.5k+ value) + 25%+ above</span>
		</div>
		<div class="grade-item">
			<span class="grade-badge" style="background-color: {getGradeColor('B+')}">B+</span>
			<span>40%+ above expected</span>
		</div>
		<div class="grade-item">
			<span class="grade-badge" style="background-color: {getGradeColor('B')}">B</span>
			<span>10-40% above expected</span>
		</div>
		<div class="grade-item">
			<span class="grade-badge" style="background-color: {getGradeColor('C')}">C</span>
			<span>Within 20% of expected</span>
		</div>
		<div class="grade-item">
			<span class="grade-badge" style="background-color: {getGradeColor('D')}">D</span>
			<span>20-40% below expected</span>
		</div>
		<div class="grade-item">
			<span class="grade-badge" style="background-color: {getGradeColor('F')}">F</span>
			<span>40%+ below expected</span>
		</div>
	</div>

	<h6>Team Draft Grades</h6>
	<p>
		Team grades compare total draft value against the draft-wide average per team.
		A team that accumulates 35%+ more value than average earns an A+.
	</p>

	<h6>Draft Class Rankings</h6>
	<p>
		Draft classes are ranked by average pick value across the entire draft. This shows which
		years produced the most valuable players overall.
	</p>

	<p class="note">
		<strong>Note:</strong> The 2021 startup draft used snake format and is excluded from aggregate
		statistics since pick position expectations differ. All subsequent drafts use linear format.
	</p>
</div>
