<?php /* A comment with "quotes" */ $open = true; ?>
<section>
  <div onclick="go()">Open</div>
  <div onclick="go()" onkeydown="go()" tabindex="0">Press</div>
  <?php if ($open): ?>
    <button>Save</button>
  <?php endif; ?>
  <?php foreach ($items as $item) { ?><li><?= htmlspecialchars($item) ?></li><?php } ?>
  <input type="text" aria-label="<?= $label ?>">
  <input type="text">
</section>
