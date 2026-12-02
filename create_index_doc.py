import docx
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
import os
import shutil
import win32com.client

def create_index_document(output_path):
    doc = Document()
    
    # Page setup - Margins 0.65 inch top/bottom, 0.8 inch left/right
    sections = doc.sections
    for section in sections:
        section.top_margin = Inches(0.65)
        section.bottom_margin = Inches(0.65)
        section.left_margin = Inches(0.8)
        section.right_margin = Inches(0.8)
        
    def set_cell_background(cell, hex_color):
        shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>')
        cell._tc.get_or_add_tcPr().append(shd)

    def set_cell_margins(cell, top=80, bottom=80, left=130, right=130):
        tcPr = cell._tc.get_or_add_tcPr()
        tcMar = OxmlElement('w:tcMar')
        for m, val in [('top', top), ('bottom', bottom), ('left', left), ('right', right)]:
            node = OxmlElement(f'w:{m}')
            node.set(qn('w:w'), str(val))
            node.set(qn('w:type'), 'dxa')
            tcMar.append(node)
        tcPr.append(tcMar)

    def set_table_borders(table, color="CBD5E0", sz="4"):
        tblPr = table._tbl.tblPr
        borders = parse_xml(
            f'<w:tblBorders {nsdecls("w")}>'
            f'<w:top w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
            f'<w:bottom w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
            f'<w:left w:val="none"/>'
            f'<w:right w:val="none"/>'
            f'<w:insideH w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
            f'<w:insideV w:val="none"/>'
            f'</w:tblBorders>'
        )
        tblPr.append(borders)

    # Document Header Title Banner
    p_inst = doc.add_paragraph()
    p_inst.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_inst.paragraph_format.space_before = Pt(0)
    p_inst.paragraph_format.space_after = Pt(2)
    run_inst = p_inst.add_run('SOFTWARE DEVELOPMENT LABORATORY (SD-LAB)')
    run_inst.font.name = 'Calibri'
    run_inst.font.size = Pt(12)
    run_inst.font.bold = True
    run_inst.font.color.rgb = RGBColor(74, 85, 104)

    p_proj = doc.add_paragraph()
    p_proj.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_proj.paragraph_format.space_before = Pt(2)
    p_proj.paragraph_format.space_after = Pt(4)
    run_proj = p_proj.add_run('RBLA HANDMADE PRODUCTS E-COMMERCE PLATFORM')
    run_proj.font.name = 'Calibri'
    run_proj.font.size = Pt(16)
    run_proj.font.bold = True
    run_proj.font.color.rgb = RGBColor(26, 54, 93)

    p_sub = doc.add_paragraph()
    p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_sub.paragraph_format.space_before = Pt(0)
    p_sub.paragraph_format.space_after = Pt(4)
    run_sub = p_sub.add_run('PROJECT RECORD REPORT • ACADEMIC YEAR 2025 – 2026')
    run_sub.font.name = 'Calibri'
    run_sub.font.size = Pt(10)
    run_sub.font.bold = True
    run_sub.font.color.rgb = RGBColor(113, 128, 150)

    p_auth = doc.add_paragraph()
    p_auth.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_auth.paragraph_format.space_before = Pt(0)
    p_auth.paragraph_format.space_after = Pt(8)
    run_auth = p_auth.add_run('Candidate: EZHIL MAMNOSE P | System: 3-Tier Decoupled MERN Architecture')
    run_auth.font.name = 'Calibri'
    run_auth.font.size = Pt(9.5)
    run_auth.font.color.rgb = RGBColor(45, 55, 72)

    # Section 1 Heading: TABLE OF CONTENTS
    p_toc = doc.add_paragraph()
    p_toc.paragraph_format.space_before = Pt(4)
    p_toc.paragraph_format.space_after = Pt(4)
    run_toc = p_toc.add_run('TABLE OF CONTENTS')
    run_toc.font.name = 'Calibri'
    run_toc.font.size = Pt(12)
    run_toc.font.bold = True
    run_toc.font.color.rgb = RGBColor(26, 54, 93)

    # TOC Data Items: (sno, sec_no, title, page_no, is_chapter)
    toc_data = [
        # Chapter 1
        ('1', '1.0', 'INTRODUCTION', '1', True),
        ('2', '1.1', 'Overview of the Project', '1', False),
        ('3', '1.2', 'Purpose and Objectives for Developing the Platform', '1', False),
        ('4', '1.3', 'The Need for an Online Platform for Handmade Products', '2', False),
        ('5', '1.4', 'Major Functionalities of the Website', '2', False),
        # Chapter 2
        ('6', '2.0', 'BACKGROUND STUDY', '3', True),
        ('7', '2.1', 'Background and Motivation', '3', False),
        ('8', '2.2', 'Challenges in Online Management of Handmade Products', '3', False),
        ('9', '2.3', 'Existing Solutions vs. Solution in RBLA Platform', '4', False),
        ('10', '2.4', 'Advantages and Limitations of the Current Implementation', '5', False),
        # Chapter 3
        ('11', '3.0', 'SYSTEM DESIGN', '6', True),
        ('12', '3.1', 'System Overview', '6', False),
        ('13', '3.2', 'System Architecture (Three-Tier Client-Server Architecture)', '6', False),
        ('14', '3.3', 'System Workflow', '7', False),
        ('15', '3.4', 'Data Flow', '7', False),
        ('16', '3.5', 'Database Design & Collection Schemas', '8', False),
        ('17', '3.6', 'User Interface Design', '13', False),
        ('18', '3.7', 'Overall System Design Summary', '13', False),
        # Chapter 4
        ('19', '4.0', 'MODULE DESIGN', '14', True),
        ('20', '4.1', 'Module 1: Track Order and Share Option', '14', False),
        ('21', '4.2', 'Module 2: Recently Viewed Products', '17', False),
        ('22', '4.3', 'Module 3: Cancel Order Module', '20', False),
        # Chapter 5
        ('23', '5.0', 'RESULTS', '23', True),
        ('24', '5.1', 'Recently Viewed', '23', False),
        ('25', '5.2', 'Cancel Order', '24', False),
        ('26', '5.3', 'Track Orders & Share Products Option', '25', False),
    ]

    headers = ['S. NO.', 'CHAPTER / SECTION', 'TITLE / TOPIC', 'PAGE NO.']
    col_widths = [Inches(0.8), Inches(1.8), Inches(3.6), Inches(0.9)]

    table = doc.add_table(rows=len(toc_data) + 1, cols=4)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(table, color="CBD5E0", sz="4")

    # Header Row
    hdr_cells = table.rows[0].cells
    for i, title in enumerate(headers):
        hdr_cells[i].text = title
        set_cell_background(hdr_cells[i], "1A365D")
        set_cell_margins(hdr_cells[i], top=90, bottom=90, left=120, right=120)
        p = hdr_cells[i].paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER if i in [0, 1, 3] else WD_ALIGN_PARAGRAPH.LEFT
        for run in p.runs:
            run.font.name = 'Calibri'
            run.font.size = Pt(9.5)
            run.font.bold = True
            run.font.color.rgb = RGBColor(255, 255, 255)

    # Data Rows
    for row_idx, (sno, sec_no, title, page_no, is_chapter) in enumerate(toc_data):
        row_cells = table.rows[row_idx + 1].cells
        
        # S.No.
        row_cells[0].text = sno
        p0 = row_cells[0].paragraphs[0]
        p0.alignment = WD_ALIGN_PARAGRAPH.CENTER
        
        # Section No.
        row_cells[1].text = sec_no
        p1 = row_cells[1].paragraphs[0]
        p1.alignment = WD_ALIGN_PARAGRAPH.CENTER
        
        # Title
        row_cells[2].text = ('    ' if not is_chapter else '') + title
        p2 = row_cells[2].paragraphs[0]
        p2.alignment = WD_ALIGN_PARAGRAPH.LEFT
        
        # Page No.
        row_cells[3].text = page_no
        p3 = row_cells[3].paragraphs[0]
        p3.alignment = WD_ALIGN_PARAGRAPH.CENTER

        # Shading & Styling
        bg_color = "EDF2F7" if is_chapter else ("FFFFFF" if row_idx % 2 == 0 else "F8FAFC")
        for i in range(4):
            set_cell_background(row_cells[i], bg_color)
            set_cell_margins(row_cells[i], top=48 if not is_chapter else 65, bottom=48 if not is_chapter else 65, left=120, right=120)
            p = row_cells[i].paragraphs[0]
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            for run in p.runs:
                run.font.name = 'Calibri'
                run.font.size = Pt(9 if not is_chapter else 9.5)
                if is_chapter:
                    run.font.bold = True
                    run.font.color.rgb = RGBColor(26, 54, 93)
                else:
                    run.font.color.rgb = RGBColor(45, 55, 72)

    # Apply widths
    for row in table.rows:
        for i, w in enumerate(col_widths):
            row.cells[i].width = w

    # Page Break for List of Tables and Figures
    doc.add_page_break()

    # Section 2 Heading: LIST OF TABLES
    p_lot = doc.add_paragraph()
    p_lot.paragraph_format.space_before = Pt(10)
    p_lot.paragraph_format.space_after = Pt(6)
    run_lot = p_lot.add_run('LIST OF TABLES')
    run_lot.font.name = 'Calibri'
    run_lot.font.size = Pt(13)
    run_lot.font.bold = True
    run_lot.font.color.rgb = RGBColor(26, 54, 93)

    tables_data = [
        ('1', 'Table 2.3', 'Evaluation Metric: Existing Solutions vs. Solution in RBLA Platform', '4'),
        ('2', 'Table 3.1', 'Model Specification: Product Collection Schema (Product.js)', '9'),
        ('3', 'Table 3.2', 'Model Specification: Order Collection Schema (Order.js)', '10'),
        ('4', 'Table 3.3', 'Model Specification: ReturnRequest Collection Schema (ReturnRequest.js)', '11'),
        ('5', 'Table 3.4', 'Model Specification: Review Collection Schema (Review.js)', '12'),
    ]

    t_table = doc.add_table(rows=len(tables_data) + 1, cols=4)
    t_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(t_table, color="CBD5E0", sz="4")

    t_headers = ['S. NO.', 'TABLE NO.', 'TABLE TITLE / DESCRIPTION', 'PAGE NO.']
    for i, title in enumerate(t_headers):
        t_table.rows[0].cells[i].text = title
        set_cell_background(t_table.rows[0].cells[i], "1A365D")
        set_cell_margins(t_table.rows[0].cells[i], top=130, bottom=130, left=140, right=140)
        p = t_table.rows[0].cells[i].paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER if i in [0, 1, 3] else WD_ALIGN_PARAGRAPH.LEFT
        for run in p.runs:
            run.font.name = 'Calibri'
            run.font.size = Pt(10)
            run.font.bold = True
            run.font.color.rgb = RGBColor(255, 255, 255)

    for row_idx, (sno, tbl_no, title, page_no) in enumerate(tables_data):
        row_cells = t_table.rows[row_idx + 1].cells
        row_cells[0].text = sno
        row_cells[0].paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER
        row_cells[1].text = tbl_no
        row_cells[1].paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER
        row_cells[2].text = title
        row_cells[2].paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.LEFT
        row_cells[3].text = page_no
        row_cells[3].paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER

        bg_color = "FFFFFF" if row_idx % 2 == 0 else "F8FAFC"
        for i in range(4):
            set_cell_background(row_cells[i], bg_color)
            set_cell_margins(row_cells[i], top=80, bottom=80, left=120, right=120)
            p = row_cells[i].paragraphs[0]
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            for run in p.runs:
                run.font.name = 'Calibri'
                run.font.size = Pt(9.5)
                run.font.color.rgb = RGBColor(45, 55, 72)

    for row in t_table.rows:
        for i, w in enumerate(col_widths):
            row.cells[i].width = w

    # Section 3 Heading: LIST OF FIGURES
    p_lof = doc.add_paragraph()
    p_lof.paragraph_format.space_before = Pt(20)
    p_lof.paragraph_format.space_after = Pt(6)
    run_lof = p_lof.add_run('LIST OF FIGURES')
    run_lof.font.name = 'Calibri'
    run_lof.font.size = Pt(13)
    run_lof.font.bold = True
    run_lof.font.color.rgb = RGBColor(26, 54, 93)

    figures_data = [
        ('1', 'Figure 1', 'RBLA Platform 3-Tier System Architecture and External Services Integration', '6'),
        ('2', 'Figure 2', 'Database Entity-Relationship (ER) Diagram with Cardinalities and Field Types', '8'),
        ('3', 'Figure 3', 'Track Order and Share Option Operational Process Flowchart', '16'),
        ('4', 'Figure 4', 'Recently Viewed Products Client-Side Storage & Synchronization Flowchart', '19'),
        ('5', 'Figure 5', 'Cancel Order Transactional Execution & Stock Rollback Flowchart', '22'),
    ]

    f_table = doc.add_table(rows=len(figures_data) + 1, cols=4)
    f_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(f_table, color="CBD5E0", sz="4")

    f_headers = ['S. NO.', 'FIGURE NO.', 'FIGURE CAPTION / DESCRIPTION', 'PAGE NO.']
    for i, title in enumerate(f_headers):
        f_table.rows[0].cells[i].text = title
        set_cell_background(f_table.rows[0].cells[i], "1A365D")
        set_cell_margins(f_table.rows[0].cells[i], top=130, bottom=130, left=140, right=140)
        p = f_table.rows[0].cells[i].paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER if i in [0, 1, 3] else WD_ALIGN_PARAGRAPH.LEFT
        for run in p.runs:
            run.font.name = 'Calibri'
            run.font.size = Pt(10)
            run.font.bold = True
            run.font.color.rgb = RGBColor(255, 255, 255)

    for row_idx, (sno, fig_no, title, page_no) in enumerate(figures_data):
        row_cells = f_table.rows[row_idx + 1].cells
        row_cells[0].text = sno
        row_cells[0].paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER
        row_cells[1].text = fig_no
        row_cells[1].paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER
        row_cells[2].text = title
        row_cells[2].paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.LEFT
        row_cells[3].text = page_no
        row_cells[3].paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER

        bg_color = "FFFFFF" if row_idx % 2 == 0 else "F8FAFC"
        for i in range(4):
            set_cell_background(row_cells[i], bg_color)
            set_cell_margins(row_cells[i], top=80, bottom=80, left=120, right=120)
            p = row_cells[i].paragraphs[0]
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            for run in p.runs:
                run.font.name = 'Calibri'
                run.font.size = Pt(9.5)
                run.font.color.rgb = RGBColor(45, 55, 72)

    for row in f_table.rows:
        for i, w in enumerate(col_widths):
            row.cells[i].width = w

    doc.save(output_path)
    print(f'Document successfully created at {output_path}')

if __name__ == '__main__':
    doc_path = os.path.abspath('INDEX_TABLE_OF_CONTENTS.docx')
    create_index_document(doc_path)
    
    # Also copy to EZHIL MAMNOSE SD-LAB WORKS
    dest_dir = os.path.abspath('EZHIL MAMNOSE SD-LAB WORKS')
    os.makedirs(dest_dir, exist_ok=True)
    shutil.copy2(doc_path, os.path.join(dest_dir, 'INDEX_TABLE_OF_CONTENTS.docx'))
    print('Copied to EZHIL MAMNOSE SD-LAB WORKS')

    # Convert to PDF
    pdf_path = os.path.abspath('INDEX_TABLE_OF_CONTENTS.pdf')
    word = win32com.client.Dispatch('Word.Application')
    word.Visible = False
    try:
        wdoc = word.Documents.Open(doc_path)
        wdoc.SaveAs2(pdf_path, FileFormat=17) # 17 = wdFormatPDF
        wdoc.Close(False)
        shutil.copy2(pdf_path, os.path.join(dest_dir, 'INDEX_TABLE_OF_CONTENTS.pdf'))
        print(f'PDF successfully generated at {pdf_path} and copied to destination!')
    except Exception as e:
        print(f'PDF conversion error: {e}')
    finally:
        word.Quit()
