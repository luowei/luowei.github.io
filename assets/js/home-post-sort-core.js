(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
    return;
  }

  root.LuoweiHomePostSort = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var encoder = typeof TextEncoder === "function" ? new TextEncoder() : null;

  function utf8Bytes(value) {
    var text = String(value == null ? "" : value);
    if (encoder) {
      return encoder.encode(text);
    }

    var encoded = [];
    for (var index = 0; index < text.length; index += 1) {
      var codePoint = text.codePointAt(index);
      if (codePoint > 0xffff) {
        index += 1;
      }
      if (codePoint <= 0x7f) {
        encoded.push(codePoint);
      } else if (codePoint <= 0x7ff) {
        encoded.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
      } else if (codePoint <= 0xffff) {
        encoded.push(0xe0 | (codePoint >> 12), 0x80 | ((codePoint >> 6) & 0x3f), 0x80 | (codePoint & 0x3f));
      } else {
        encoded.push(
          0xf0 | (codePoint >> 18),
          0x80 | ((codePoint >> 12) & 0x3f),
          0x80 | ((codePoint >> 6) & 0x3f),
          0x80 | (codePoint & 0x3f)
        );
      }
    }
    return encoded;
  }

  function compareUtf8(left, right) {
    var leftBytes = utf8Bytes(left);
    var rightBytes = utf8Bytes(right);
    var length = Math.min(leftBytes.length, rightBytes.length);
    for (var index = 0; index < length; index += 1) {
      if (leftBytes[index] !== rightBytes[index]) {
        return leftBytes[index] < rightBytes[index] ? -1 : 1;
      }
    }
    if (leftBytes.length === rightBytes.length) {
      return 0;
    }
    return leftBytes.length < rightBytes.length ? -1 : 1;
  }

  function timestamp(value) {
    var parsed = Date.parse(value || "");
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  function sortPosts(items, sort) {
    var usePublished = sort === "published";
    var primaryKey = usePublished ? "date" : "lastmod";
    var secondaryKey = usePublished ? "lastmod" : "date";

    return items.slice().sort(function (left, right) {
      var primary = timestamp(right[primaryKey]) - timestamp(left[primaryKey]);
      if (primary !== 0) {
        return primary;
      }

      var secondary = timestamp(right[secondaryKey]) - timestamp(left[secondaryKey]);
      if (secondary !== 0) {
        return secondary;
      }

      return compareUtf8(left.slug || left.url || "", right.slug || right.url || "");
    });
  }

  return {
    compareUtf8: compareUtf8,
    sortPosts: sortPosts
  };
});
