(function () {
  var select = document.querySelector("[data-home-post-sort]");
  var list = document.querySelector("[data-home-post-list]");
  var pagination = document.querySelector("[data-home-post-pagination]");
  var status = document.querySelector("[data-home-sort-status]");

  if (
    !(select instanceof HTMLSelectElement) ||
    !(list instanceof HTMLElement) ||
    !(pagination instanceof HTMLElement)
  ) {
    return;
  }

  var pageSize = Math.max(1, Number(list.getAttribute("data-page-size")) || 20);
  var dataPromise = null;
  var posts = null;
  var currentSort = "updated";
  var currentPage = Math.max(1, Number(list.getAttribute("data-page-number")) || 1);
  var requestSequence = 0;

  function withAssetVersion(url) {
    var config = window.LUOWEI_SITE_CONFIG || {};
    var version = config.assetVersion ? String(config.assetVersion) : "";
    return version ? url + "?v=" + encodeURIComponent(version) : url;
  }

  function normalizeIndexPayload(payload) {
    var schema = Array.isArray(payload) && Array.isArray(payload[1]) ? payload[1] : [];
    var rows = Array.isArray(payload) && Array.isArray(payload[2]) ? payload[2] : [];
    var titleIndex = schema.indexOf("title");
    var urlIndex = schema.indexOf("url");
    var summaryIndex = schema.indexOf("summary");
    var categoriesIndex = schema.indexOf("categories");
    var categoryUrlsIndex = schema.indexOf("categoryUrls");
    var tagsIndex = schema.indexOf("tags");
    var tagUrlsIndex = schema.indexOf("tagUrls");
    var dateIndex = schema.indexOf("date");
    var lastmodIndex = schema.indexOf("lastmod");
    var dateLabelIndex = schema.indexOf("dateLabel");
    var monthIndex = schema.indexOf("month");

    return rows.map(function (row) {
      return {
        title: String(row[titleIndex] || ""),
        url: String(row[urlIndex] || ""),
        summary: String(row[summaryIndex] || ""),
        categories: Array.isArray(row[categoriesIndex]) ? row[categoriesIndex].map(String) : [],
        categoryUrls: Array.isArray(row[categoryUrlsIndex]) ? row[categoryUrlsIndex].map(String) : [],
        tags: Array.isArray(row[tagsIndex]) ? row[tagsIndex].map(String) : [],
        tagUrls: Array.isArray(row[tagUrlsIndex]) ? row[tagUrlsIndex].map(String) : [],
        date: String(row[dateIndex] || ""),
        lastmod: String(row[lastmodIndex] || ""),
        dateLabel: String(row[dateLabelIndex] || ""),
        month: String(row[monthIndex] || "")
      };
    });
  }

  function fetchPosts() {
    if (!dataPromise) {
      var codec = window.__publicDataCodec;
      if (!codec || typeof codec.fetchMessagePackGzip !== "function") {
        return Promise.reject(new Error("文章排序索引解码器不可用"));
      }

      dataPromise = codec
        .fetchMessagePackGzip(withAssetVersion("/assets/site/home-posts-v1.msgpack.gz"))
        .then(normalizeIndexPayload)
        .catch(function (error) {
          dataPromise = null;
          throw error;
        });
    }

    return dataPromise;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function timestamp(value) {
    var parsed = Date.parse(value || "");
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  function sortPosts(items, sort) {
    var primaryKey = sort === "published" ? "date" : "lastmod";
    return items.slice().sort(function (left, right) {
      var primary = timestamp(right[primaryKey]) - timestamp(left[primaryKey]);
      if (primary !== 0) {
        return primary;
      }

      var secondary = timestamp(right.date) - timestamp(left.date);
      if (secondary !== 0) {
        return secondary;
      }

      return String(left.url || "").localeCompare(String(right.url || ""));
    });
  }

  function renderPostCard(post) {
    var category =
      post.categories.length && post.categoryUrls.length
        ? '，类别： <a href="' +
          escapeHtml(post.categoryUrls[0]) +
          '">' +
          escapeHtml(post.categories[0]) +
          "</a>"
        : "";
    var tags = post.tags
      .slice(0, 4)
      .map(function (tag, index) {
        var url = post.tagUrls[index] || "";
        return '<li><a href="' + escapeHtml(url) + '">' + escapeHtml(tag) + "</a></li>";
      })
      .join("");

    return (
      '<article class="nested post-card-shell">' +
      "<header>" +
      '<h2><a href="' +
      escapeHtml(post.url) +
      '" title="查看《' +
      escapeHtml(post.title) +
      '》">' +
      escapeHtml(post.title) +
      "</a></h2>" +
      '<div class="post-card__meta-row">' +
      '<div class="post-card__meta">发表日期： <a href="/archive/' +
      escapeHtml(post.month) +
      '/" title="查看此月所有文章">' +
      escapeHtml(post.dateLabel) +
      "</a>" +
      category +
      "</div>" +
      (tags ? '<ul class="tag-box tag-box--inline">' + tags + "</ul>" : "") +
      "</div>" +
      "</header>" +
      "<section>" +
      '<p class="post-card__summary">' +
      escapeHtml(post.summary) +
      "</p>" +
      "</section>" +
      "</article>"
    );
  }

  function buildPageUrl(sort, page) {
    var params = new URLSearchParams();
    if (sort === "published") {
      params.set("sort", "published");
    }
    if (page > 1) {
      params.set("page", String(page));
    }
    var query = params.toString();
    return query ? "/?" + query : "/";
  }

  function renderLink(label, sort, targetPage, disabled) {
    if (disabled) {
      return "<span>" + escapeHtml(label) + "</span>";
    }

    return (
      '<a href="' +
      escapeHtml(buildPageUrl(sort, targetPage)) +
      '" data-home-page="' +
      targetPage +
      '">' +
      escapeHtml(label) +
      "</a>"
    );
  }

  function renderPagination(sort, page, totalPages) {
    if (totalPages <= 1) {
      return "";
    }

    return (
      '<nav class="pagination pagination-centered">' +
      "<ul>" +
      "<li>" +
      renderLink("首页", sort, 1, page <= 1) +
      "</li>" +
      "<li>" +
      renderLink("上一页", sort, page - 1, page <= 1) +
      "</li>" +
      "<li><span>" +
      page +
      " / " +
      totalPages +
      "</span></li>" +
      "<li>" +
      renderLink("下一页", sort, page + 1, page >= totalPages) +
      "</li>" +
      "<li>" +
      renderLink("末页", sort, totalPages, page >= totalPages) +
      "</li>" +
      "</ul>" +
      "</nav>"
    );
  }

  function renderState(sort, requestedPage) {
    var ordered = sortPosts(posts || [], sort);
    var totalPages = Math.max(1, Math.ceil(ordered.length / pageSize));
    var page = Math.min(Math.max(1, requestedPage || 1), totalPages);
    var start = (page - 1) * pageSize;
    var pageItems = ordered.slice(start, start + pageSize);

    currentSort = sort;
    currentPage = page;
    select.value = sort;
    list.innerHTML = pageItems.length
      ? pageItems.map(renderPostCard).join("")
      : '<p class="post-card__meta">当前还没有文章。</p>';
    pagination.innerHTML = renderPagination(sort, page, totalPages);
  }

  function updateUrl(sort, page, mode) {
    if (mode !== "push" && mode !== "replace") {
      return;
    }

    var nextUrl = buildPageUrl(sort, page);
    if (mode === "replace") {
      window.history.replaceState({}, "", nextUrl);
    } else {
      window.history.pushState({}, "", nextUrl);
    }
  }

  function setStatus(message) {
    if (!(status instanceof HTMLElement)) {
      return;
    }
    status.textContent = message || "";
    status.hidden = !message;
  }

  function loadAndRender(sort, page, historyMode) {
    var requestId = ++requestSequence;
    select.disabled = true;
    setStatus("");

    fetchPosts()
      .then(function (items) {
        if (requestId !== requestSequence) {
          return;
        }
        posts = items;
        renderState(sort, page);
        updateUrl(currentSort, currentPage, historyMode);
        select.disabled = false;
      })
      .catch(function () {
        if (requestId !== requestSequence) {
          return;
        }
        select.disabled = false;
        select.value = currentSort;
        setStatus("排序切换失败，请稍后重试。");
      });
  }

  function getUrlState() {
    var params = new URLSearchParams(window.location.search);
    var pathPageMatch = window.location.pathname.match(/\/page\/(\d+)\/?$/);
    var queryPage = Number(params.get("page") || "1");
    var pathPage = pathPageMatch ? Number(pathPageMatch[1]) : 1;
    var page = Number.isFinite(queryPage) && queryPage > 0 ? queryPage : pathPage;
    return {
      sort: params.get("sort") === "published" ? "published" : "updated",
      page: Number.isFinite(page) && page > 0 ? Math.floor(page) : 1,
      hasQueryState: params.has("sort") || params.has("page")
    };
  }

  select.addEventListener("change", function () {
    loadAndRender(select.value === "published" ? "published" : "updated", 1, "push");
  });

  pagination.addEventListener("click", function (event) {
    var target = event.target instanceof Element ? event.target.closest("[data-home-page]") : null;
    if (!(target instanceof HTMLAnchorElement)) {
      return;
    }

    event.preventDefault();
    var page = Number(target.getAttribute("data-home-page") || "1");
    if (!Number.isFinite(page) || page <= 0) {
      return;
    }
    loadAndRender(currentSort, Math.floor(page), "push");
  });

  window.addEventListener("popstate", function () {
    var state = getUrlState();
    loadAndRender(state.sort, state.page, "none");
  });

  var initialState = getUrlState();
  if (initialState.hasQueryState) {
    loadAndRender(initialState.sort, initialState.page, "replace");
  } else {
    select.value = currentSort;
  }
})();
