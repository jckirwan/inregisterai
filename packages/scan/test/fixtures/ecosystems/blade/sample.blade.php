{{-- A comment {{ with "quotes" }} --}}
<section x-data="{ open: true, label: 'Name' }">
  <div wire:click="go">Open</div>
  <div x-on:click="go()" x-on:keydown.enter="go()" tabindex="0">Press</div>
  @if ($open)
    <button type="button">Save</button>
  @else
    <x-alert :type="$kind" />
  @endif
  @foreach ($items as $item)
    <li>{{ $item->name }}</li>
  @endforeach
  @include('partials.spare')
  <div x-show="open" x-if="ready"></div>
  <input type="text" x-bind:aria-label="label">
  <input type="text">
  @csrf
</section>
