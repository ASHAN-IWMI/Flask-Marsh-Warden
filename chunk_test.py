"""
Enhanced Pickle File Analyzer with PDF Name Analysis
Diagnoses issues with pickle files and displays chunk information including PDF names
"""

import pickle
import os
import re
from pathlib import Path
from collections import defaultdict, Counter
import json

# ============================================================================
# CONFIGURATION
# ============================================================================

POSSIBLE_PATHS = [
    r"C:\Users\A.Kumarasiri\OneDrive - CGIAR\ASHAN IWMI WETLAND CHATBOT\pdf_index_enhanced.pkl",
    r"pdf_index_enhanced1.pkl",
    r".\pdf_index_enhanced1.pkl",
    r"pdf_index_enhanced.pkl",
]

# Analysis options - SET TO SHOW NATIONAL POLICY ON CLIMATE CHANGE PDF
FILTER_PDF = "National Policy on Climate Change.pdf"  # Filter by specific PDF name
MAX_CHUNKS = 50  # Show 50 chunks
SHOW_FULL_TEXT = True  # Show full text for better analysis
TEXT_PREVIEW_LENGTH = 500

# Diagnostic options
SHOW_EMPTY_CHUNKS = True  # Show chunks with empty/missing data
SHOW_PROBLEMATIC_ONLY = False  # Only show problematic chunks
MIN_TEXT_LENGTH = 10  # Flag chunks shorter than this

# ============================================================================
# HELPER FUNCTIONS
# ============================================================================

def find_pickle_file(paths):
    """Find the first existing pickle file."""
    for path in paths:
        if os.path.exists(path):
            return path
    return None

def extract_pdf_name(source_path):
    """Extract just the PDF filename from a full path."""
    if not source_path:
        return "[EMPTY SOURCE]"
    
    # Remove any query parameters or fragments
    source_path = str(source_path).split('?')[0].split('#')[0]
    
    # Extract filename
    filename = os.path.basename(source_path)
    
    # Clean up common patterns
    if filename.lower().endswith('.pdf'):
        return filename
    elif '.' in filename:
        return filename  # Has some extension
    else:
        # Try to extract from path patterns
        patterns = [
            r'([^\\/]+\.pdf)',
            r'([^\\/]+\.PDF)',
            r'([^\\/]+)\.\w+$'
        ]
        for pattern in patterns:
            match = re.search(pattern, source_path)
            if match:
                return match.group(1)
        return filename  # Return whatever we have

def is_problematic_chunk(doc, min_length=10):
    """Check if a chunk has issues."""
    issues = []
    
    # Check source
    source = doc.metadata.get("source", "")
    if not source or source.strip() == "":
        issues.append("empty_source")
    else:
        # Check if source looks like a valid file
        pdf_name = extract_pdf_name(source)
        if pdf_name in ["[EMPTY SOURCE]", "", "unknown", "none"]:
            issues.append("invalid_source_name")
    
    # Check text content
    text = doc.page_content.strip()
    if not text:
        issues.append("empty_text")
    elif len(text) < min_length:
        issues.append("very_short_text")
    
    # Check for fragmented text (lots of single words)
    words = text.split()
    if words and len(words) < 5 and len(text) < 30:
        issues.append("fragmented")
    
    # Check for repeating patterns that might indicate poor chunking
    if text:
        # Check for excessive whitespace
        if len(text) > 100 and text.count('  ') > len(text) / 20:
            issues.append("excessive_whitespace")
        # Check for repeating lines
        lines = text.split('\n')
        if len(lines) > 3 and len(set(lines[:3])) == 1:
            issues.append("repeating_lines")
    
    return issues

def analyze_chunk_quality(documents):
    """Analyze overall quality of chunks."""
    stats = {
        "total": len(documents),
        "empty_source": 0,
        "empty_text": 0,
        "very_short": 0,
        "fragmented": 0,
        "invalid_source_name": 0,
        "excessive_whitespace": 0,
        "repeating_lines": 0,
        "valid": 0
    }
    
    for doc in documents:
        issues = is_problematic_chunk(doc, MIN_TEXT_LENGTH)
        if not issues:
            stats["valid"] += 1
        else:
            for issue in issues:
                stats[issue] += 1
    
    return stats

def analyze_pdf_names(documents):
    """Extract and analyze PDF names from documents."""
    pdf_counter = Counter()
    pdf_chunk_sizes = defaultdict(list)
    pdf_metadata_stats = defaultdict(lambda: defaultdict(int))
    
    for doc in documents:
        source = doc.metadata.get("source", "")
        pdf_name = extract_pdf_name(source)
        
        # Count chunks per PDF
        pdf_counter[pdf_name] += 1
        
        # Track chunk sizes per PDF
        pdf_chunk_sizes[pdf_name].append(len(doc.page_content))
        
        # Track metadata completeness per PDF
        for key in doc.metadata.keys():
            pdf_metadata_stats[pdf_name][key] += 1
    
    return pdf_counter, pdf_chunk_sizes, pdf_metadata_stats

def summarize_pdf_statistics(pdf_counter, pdf_chunk_sizes):
    """Generate summary statistics for PDFs."""
    stats = []
    
    for pdf_name, count in pdf_counter.most_common():
        chunk_sizes = pdf_chunk_sizes[pdf_name]
        avg_size = sum(chunk_sizes) / len(chunk_sizes) if chunk_sizes else 0
        stats.append({
            "pdf_name": pdf_name,
            "chunk_count": count,
            "avg_chunk_size": avg_size,
            "min_chunk_size": min(chunk_sizes) if chunk_sizes else 0,
            "max_chunk_size": max(chunk_sizes) if chunk_sizes else 0,
            "total_chars": sum(chunk_sizes)
        })
    
    return stats

# ============================================================================
# MAIN SCRIPT
# ============================================================================

def main():
    print("="*80)
    print("🔍 ENHANCED PICKLE FILE ANALYZER - FOCUSED ON NATIONAL POLICY ON CLIMATE CHANGE")
    print("="*80)
    
    # Find file
    index_file = find_pickle_file(POSSIBLE_PATHS)
    
    if not index_file:
        print("\n❌ ERROR: File not found!")
        print("\nSearched paths:")
        for i, path in enumerate(POSSIBLE_PATHS, 1):
            print(f"   {i}. {path}")
        print("\n💡 Add the correct path to POSSIBLE_PATHS\n")
        return
    
    print(f"\n✅ Found: {index_file}")
    print(f"   Size: {os.path.getsize(index_file):,} bytes")
    
    # Load pickle
    print("\n📥 Loading...")
    try:
        with open(index_file, "rb") as f:
            data = pickle.load(f)
    except Exception as e:
        print(f"\n❌ ERROR: {e}\n")
        return
    
    print("✅ Loaded successfully!")
    
    # Extract data
    documents = data.get("documents", [])
    embeddings = data.get("embeddings")
    model = data.get("model", "Unknown")
    
    # ========================================================================
    # BASIC INFORMATION
    # ========================================================================
    print("\n" + "="*80)
    print("📊 BASIC INFORMATION")
    print("="*80)
    print(f"Total chunks      : {len(documents):,}")
    if embeddings is not None:
        print(f"Embeddings shape  : {embeddings.shape}")
    print(f"Model used        : {model}")
    
    # ========================================================================
    # PDF NAME ANALYSIS
    # ========================================================================
    print("\n" + "="*80)
    print("📁 PDF NAME ANALYSIS")
    print("="*80)
    
    pdf_counter, pdf_chunk_sizes, pdf_metadata_stats = analyze_pdf_names(documents)
    pdf_stats = summarize_pdf_statistics(pdf_counter, pdf_chunk_sizes)
    
    print(f"\n📊 Found {len(pdf_counter)} unique PDFs:")
    print("-" * 80)
    
    # Check if our target PDF exists
    target_pdf_found = False
    target_pdf_stats = None
    
    for i, stat in enumerate(pdf_stats, 1):
        if stat['pdf_name'] == FILTER_PDF:
            target_pdf_found = True
            target_pdf_stats = stat
            print(f"{i:2d}. 🎯 {stat['pdf_name'][:60]:60s} | {stat['chunk_count']:4d} chunks | "
                  f"Avg: {stat['avg_chunk_size']:.0f} chars | "
                  f"Total: {stat['total_chars']:,} chars ← TARGET PDF")
        else:
            print(f"{i:2d}. {stat['pdf_name'][:60]:60s} | {stat['chunk_count']:4d} chunks | "
                  f"Avg: {stat['avg_chunk_size']:.0f} chars | "
                  f"Total: {stat['total_chars']:,} chars")
    
    if not target_pdf_found:
        print(f"\n❌ ERROR: PDF '{FILTER_PDF}' not found in the index!")
        print("\nAvailable PDFs:")
        for pdf_name in sorted(pdf_counter.keys()):
            print(f"   • {pdf_name}")
        return
    
    # ========================================================================
    # FOCUSED ANALYSIS ON TARGET PDF
    # ========================================================================
    print("\n" + "="*80)
    print(f"🎯 FOCUSED ANALYSIS: {FILTER_PDF}")
    print("="*80)
    
    # Filter documents for target PDF
    target_documents = []
    for doc in documents:
        pdf_name = extract_pdf_name(doc.metadata.get("source", ""))
        if pdf_name == FILTER_PDF:
            target_documents.append(doc)
    
    print(f"\n📊 Statistics for '{FILTER_PDF}':")
    print(f"   • Total chunks: {len(target_documents)}")
    print(f"   • Showing: {min(MAX_CHUNKS, len(target_documents))} chunks")
    
    # Quality analysis for target PDF
    target_stats = analyze_chunk_quality(target_documents)
    print(f"\n🏥 Quality for '{FILTER_PDF}':")
    print(f"   ✅ Valid chunks: {target_stats['valid']} ({target_stats['valid']/target_stats['total']*100:.1f}%)")
    print(f"   ⚠️  Problematic chunks: {target_stats['total'] - target_stats['valid']}")
    
    # Chunk size analysis for target PDF
    target_chunk_sizes = [len(doc.page_content) for doc in target_documents]
    if target_chunk_sizes:
        print(f"\n📏 Chunk sizes for '{FILTER_PDF}':")
        print(f"   • Average: {sum(target_chunk_sizes)/len(target_chunk_sizes):.0f} chars")
        print(f"   • Range: {min(target_chunk_sizes)} - {max(target_chunk_sizes)} chars")
        print(f"   • Median: {sorted(target_chunk_sizes)[len(target_chunk_sizes)//2]} chars")
    
    # ========================================================================
    # DISPLAY CHUNKS FROM TARGET PDF
    # ========================================================================
    print("\n" + "="*80)
    print(f"📄 DISPLAYING {MAX_CHUNKS} CHUNKS FROM: {FILTER_PDF}")
    print("="*80)
    
    # Limit to MAX_CHUNKS
    display_docs = target_documents[:MAX_CHUNKS]
    
    print(f"\nShowing chunks 1-{len(display_docs)} of {len(target_documents)} total chunks:\n")
    
    for i, doc in enumerate(display_docs, 1):
        # Check if problematic
        issues = is_problematic_chunk(doc, MIN_TEXT_LENGTH)
        status = "⚠️ " if issues else "✅"
        
        print(f"{'─'*80}")
        print(f"{status} CHUNK {i}/{len(display_docs)} (Global: {documents.index(doc) if doc in documents else 'N/A'})")
        if issues:
            print(f"   Issues: {', '.join(issues)}")
        print(f"{'─'*80}")
        
        # Source info
        source = doc.metadata.get("source", "[EMPTY]")
        pdf_name = extract_pdf_name(source)
        print(f"📁 Source path: {source if source else '[EMPTY]'}")
        print(f"📄 PDF name   : {pdf_name}")
        
        # All metadata
        if doc.metadata:
            print(f"📋 Metadata:")
            for key, value in sorted(doc.metadata.items()):
                if key != "source":
                    # Truncate long metadata values
                    value_str = str(value)
                    if len(value_str) > 100:
                        value_str = value_str[:100] + "..."
                    print(f"   • {key}: {value_str}")
        else:
            print(f"📋 Metadata: [NONE]")
        
        # Content
        text = doc.page_content
        text_length = len(text)
        
        print(f"\n📝 Content ({text_length} characters):")
        print("─" * 80)
        
        if not text.strip():
            print("[EMPTY CONTENT]")
        else:
            # Show full text
            print(text)
            
            # Add analysis for long chunks
            if text_length > 1000:
                words = text.split()
                print(f"\n📈 Content analysis:")
                print(f"   • Words: {len(words)}")
                print(f"   • Avg word length: {sum(len(w) for w in words)/len(words):.1f} chars")
                
                # Check for common patterns
                if any(term in text.lower() for term in ['climate', 'policy', 'change']):
                    print(f"   • Contains climate-related terms: YES")
        
        print()
    
    # ========================================================================
    # ADDITIONAL ANALYSIS
    # ========================================================================
    print("="*80)
    print("📊 ADDITIONAL ANALYSIS OF TARGET PDF")
    print("="*80)
    
    # Check for page numbers
    page_numbers = []
    for doc in target_documents:
        if "page" in doc.metadata:
            page_numbers.append(doc.metadata.get("page"))
    
    if page_numbers:
        unique_pages = set(page_numbers)
        print(f"\n📄 Page coverage:")
        print(f"   • Unique pages: {len(unique_pages)}")
        print(f"   • Page range: {min(unique_pages)} - {max(unique_pages)}")
    
    # Check text patterns
    print(f"\n🔍 Text patterns in first 5 chunks:")
    for i, doc in enumerate(target_documents[:5], 1):
        text = doc.page_content
        first_line = text.split('\n')[0][:80] if text else ""
        print(f"   Chunk {i}: {first_line}...")
    
    # ========================================================================
    # RECOMMENDATIONS
    # ========================================================================
    print("="*80)
    print("💡 RECOMMENDATIONS FOR THIS PDF")
    print("="*80)
    
    recommendations = []
    
    if target_stats['empty_source'] > 0:
        recommendations.append(f"⚠️  Found {target_stats['empty_source']} chunks with empty source")
    
    if target_stats['empty_text'] > 0:
        recommendations.append(f"⚠️  Found {target_stats['empty_text']} chunks with empty text")
    
    if target_stats['very_short'] > 0:
        recommendations.append(f"⚠️  Found {target_stats['very_short']} chunks with very short text")
        recommendations.append("   → Consider merging with adjacent chunks")
    
    if target_stats['fragmented'] > 0:
        recommendations.append(f"⚠️  Found {target_stats['fragmented']} chunks with fragmented text")
        recommendations.append("   → May indicate poor text extraction from PDF")
    
    quality_ratio = target_stats['valid'] / target_stats['total']
    if quality_ratio > 0.9:
        recommendations.append(f"✅ Excellent quality: {quality_ratio*100:.1f}% valid chunks")
    elif quality_ratio > 0.7:
        recommendations.append(f"⚠️  Good quality: {quality_ratio*100:.1f}% valid chunks")
        recommendations.append("   → Consider cleaning up remaining issues")
    else:
        recommendations.append(f"❌ Poor quality: Only {quality_ratio*100:.1f}% valid chunks")
        recommendations.append("   → Recommend reprocessing this PDF")
    
    # Check chunk size consistency
    if target_chunk_sizes:
        size_variance = max(target_chunk_sizes) / min(target_chunk_sizes) if min(target_chunk_sizes) > 0 else 0
        if size_variance > 10:
            recommendations.append(f"⚠️  High chunk size variance (ratio: {size_variance:.1f})")
            recommendations.append("   → Chunks are very inconsistent in size")
    
    # Display recommendations
    if recommendations:
        for rec in recommendations:
            print(rec)
    else:
        print("✅ No major issues detected with this PDF!")
    
    # Save focused analysis
    analysis_summary = {
        "target_pdf": FILTER_PDF,
        "total_chunks": len(target_documents),
        "displayed_chunks": len(display_docs),
        "quality_stats": target_stats,
        "chunk_size_stats": {
            "average": sum(target_chunk_sizes)/len(target_chunk_sizes) if target_chunk_sizes else 0,
            "min": min(target_chunk_sizes) if target_chunk_sizes else 0,
            "max": max(target_chunk_sizes) if target_chunk_sizes else 0,
            "median": sorted(target_chunk_sizes)[len(target_chunk_sizes)//2] if target_chunk_sizes else 0
        },
        "sample_chunks": [
            {
                "chunk_index": i,
                "text_preview": doc.page_content[:200] + "..." if len(doc.page_content) > 200 else doc.page_content,
                "length": len(doc.page_content),
                "issues": is_problematic_chunk(doc, MIN_TEXT_LENGTH)
            }
            for i, doc in enumerate(display_docs[:5], 1)
        ]
    }
    
    # Save to JSON file
    summary_file = f"analysis_{FILTER_PDF.replace('.pdf', '').replace(' ', '_')}_summary.json"
    try:
        with open(summary_file, 'w', encoding='utf-8') as f:
            json.dump(analysis_summary, f, indent=2, default=str)
        print(f"\n📊 Analysis summary saved to: {summary_file}")
    except Exception as e:
        print(f"\n⚠️  Could not save summary: {e}")
    
    print("\n" + "="*80)
    print(f"✅ Analysis of '{FILTER_PDF}' complete!")
    print("="*80 + "\n")
    

if __name__ == "__main__":
    main()