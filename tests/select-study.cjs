async function selectStudy(page, label, value) {
  await page.getByRole('combobox', { name: label }).click();
  await page.getByRole('listbox', { name: label }).locator(`[role="option"][data-value="${value}"]`).click();
}
function studyOptions(page,label){return page.getByRole('listbox',{name:label,includeHidden:true}).getByRole('option',{includeHidden:true});}
module.exports={selectStudy,studyOptions};
