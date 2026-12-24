// Playground demo harness for DateFilter: displays the computed ?due[gte]=...
// query string preview beside the chip. Core date-filter logic lives in @harmo-ui/js.
{
  for (const chip of document.querySelectorAll('.hfilter-chip[aria-haspopup="dialog"]')) {
    const query = chip.closest(".play-demo")?.querySelector("[data-example-query]");
    if (!query) continue;
    const renderQuery = ({ gte, lte }) => {
      const kept = [gte !== null && `due[gte]=${gte}`, lte !== null && `due[lte]=${lte}`];
      query.textContent = `?${kept.filter(Boolean).join("&")}`;
    };
    const read = (val) => (val === undefined || val === "" ? null : Number(val));
    renderQuery({ gte: read(chip.dataset.gte), lte: read(chip.dataset.lte) });
    chip.addEventListener("harmo:date-filter", (event) => renderQuery(event.detail));
  }
}
