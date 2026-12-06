import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { TESTIMONIALS, BLOGS } from '../data/hospitalData';
import { EyebrowLineDot } from './BrandSvg';

export default function TestimonialsAndBlogs() {
  const [testPage, setTestPage] = useState(0);
  const totalPages = Math.ceil(TESTIMONIALS.length / 2);

  const visibleTestimonials = TESTIMONIALS.slice(testPage * 2, testPage * 2 + 2);

  return (
    <>
      {/* Testimonials Section */}
      <section className="testimonial-section" aria-label="Patient Testimonials">
        <div className="ph-container">
          <div className="testimonial-grid">
            {/* Left Intro */}
            <div className="testimonial-intro" data-reveal="left">
              <div className="ph-eyebrow-wrap">
                <span className="ph-eyebrow">Testimonials</span>
                <EyebrowLineDot />
              </div>
              <h2 className="ph-section-title">What Our Patient Says</h2>
              <p>
                A chorus of gratitude, sharing experiences that highlight exceptional care,
                compassion and medical excellence.
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  type="button"
                  className="test-arrow-btn"
                  onClick={() => setTestPage((p) => (p - 1 + totalPages) % totalPages)}
                  aria-label="Previous testimonials"
                >
                  <i className="fa-solid fa-chevron-left" />
                </button>
                <button
                  type="button"
                  className="test-arrow-btn"
                  onClick={() => setTestPage((p) => (p + 1) % totalPages)}
                  aria-label="Next testimonials"
                >
                  <i className="fa-solid fa-chevron-right" />
                </button>
              </div>
            </div>

            {/* Right 2-up Carousel Cards */}
            <div data-reveal="right" data-delay="1">
              <div className="testimonial-cards-pair">
                {visibleTestimonials.map((item) => (
                  <div key={`${testPage}-${item.id}`} className="testimonial-card">
                    <div className="testimonial-card-body">
                      <div className="testimonial-quote-mark" aria-hidden="true">
                        &ldquo;
                      </div>
                      <p>&ldquo;{item.quote}&rdquo;</p>
                    </div>
                    <div className="testimonial-card-footer">
                      <h5>{item.author}</h5>
                      <span>{item.role}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recent Blogs Section */}
      <section className="blogs-section" aria-label="Recent Blogs">
        <img
          src="/images/blog-screening.jpg"
          alt=""
          aria-hidden="true"
          className="section-merged-backdrop"
        />
        <div className="ph-container">
          <div className="section-header-row" data-reveal="up">
            <div>
              <div className="ph-eyebrow-wrap">
                <span className="ph-eyebrow">Keeping You Well</span>
                <EyebrowLineDot />
              </div>
              <h2 className="ph-section-title">Recent Blogs</h2>
            </div>
            <Link to="/blogs" className="btn1">
              View All
            </Link>
          </div>

          <div className="blogs-grid">
            {BLOGS.map((post, idx) => (
              <article
                key={post.slug}
                className="blog-card"
                data-reveal="up"
                data-delay={String(idx + 1)}
              >
                <Link to={`/blogs/${post.slug}`} className="blog-thumb">
                  <img src={post.image} alt={post.title} />
                </Link>
                <div className="blog-meta">
                  <span>
                    <i className="fa-regular fa-clock" /> {post.date}
                  </span>
                  <span>
                    <i className="fa-regular fa-folder" /> {post.category}
                  </span>
                </div>
                <h3>
                  <Link to={`/blogs/${post.slug}`}>{post.title}</Link>
                </h3>
                <p className="blog-excerpt">{post.excerpt}</p>
                <div>
                  <Link to={`/blogs/${post.slug}`} className="btn2">
                    Read More
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
