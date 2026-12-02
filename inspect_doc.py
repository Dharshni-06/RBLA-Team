import docx

doc = docx.Document('RBLA_Handmade_Ecommerce_Project_Record.docx')
print("Total paragraphs:", len(doc.paragraphs))
for i in range(85, 155):
    if i < len(doc.paragraphs):
        p = doc.paragraphs[i]
        runs_info = "".join([f"[img]" if r._element.xpath('.//a:blip') else "" for r in p.runs])
        print(f'{i}: "{p.text[:60]}" {runs_info}')
