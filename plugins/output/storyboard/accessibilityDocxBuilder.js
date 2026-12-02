const fs = require("fs");

const {
  Document,
  Packer,
  Paragraph,
  HeadingLevel,
  TextRun
} = require("docx");

const { renderImages } = require("./images");

/**
 * Convert Mongo objects / ObjectIds to plain JSON-safe values.
 */
function normalizeForJson(obj) {

  return JSON.parse(
    JSON.stringify(
      obj,
      (key, value) => {

        // Mongo ObjectId
        if (
          value &&
          typeof value === "object" &&
          value._bsontype === "ObjectId"
        ) {
          return value.toString();
        }

        return value;
      }
    )
  );

}

/**
 * Render JSON as a monospace block.
 */
function addJsonBlock(children, obj) {

  const normalized =
    normalizeForJson(obj);

  const json =
    JSON.stringify(
      normalized,
      null,
      2
    );

  json
    .split("\n")
    .forEach(line => {

      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: line,
              font: "Consolas",
              size: 18
            })
          ]
        })
      );

    });

}

/**
 * Add a visual section separator.
 */
function addSeparator(children) {

  children.push(
    new Paragraph({
      text:
        "============================================================"
    })
  );

}

/**
 * Add a hierarchy heading.
 */
function addHeading(
  children,
  text,
  level
) {

  children.push(
    new Paragraph({
      text,
      heading: level
    })
  );

}

module.exports = async function buildAccessibilityDocx(
  data,
  outputPath,
  done
) {

  try {

    const children = [];

    const hierarchy =
      data._accessibilityHierarchy || [];

    const assetMap =
      data._storyboardAssets || {};

    /**
     * COURSE
     */

    addHeading(
      children,
      "COURSE",
      HeadingLevel.TITLE
    );

    addJsonBlock(
      children,
      data.course
    );

    addSeparator(children);

    /**
     * CONFIG
     */

    addHeading(
      children,
      "CONFIG",
      HeadingLevel.HEADING_1
    );

    addJsonBlock(
      children,
      data.config
    );

    addSeparator(children);

    /**
     * PAGES
     */

    for (const pageNode of hierarchy) {

      addHeading(
        children,
        `PAGE - ${pageNode.page.title || ""}`,
        HeadingLevel.HEADING_1
      );

      addJsonBlock(
        children,
        pageNode.page
      );

      await renderImages(
        pageNode.page,
        assetMap,
        children
      );

      addSeparator(children);

      /**
       * ARTICLES
       */

      for (const articleNode of pageNode.articles) {

        addHeading(
          children,
          `ARTICLE - ${
            articleNode.article.title || ""
          }`,
          HeadingLevel.HEADING_2
        );

        addJsonBlock(
          children,
          articleNode.article
        );

        addSeparator(children);

        /**
         * BLOCKS
         */

        for (const blockNode of articleNode.blocks) {

          addHeading(
            children,
            `BLOCK - ${
              blockNode.block.title || ""
            }`,
            HeadingLevel.HEADING_3
          );

          addJsonBlock(
            children,
            blockNode.block
          );

          addSeparator(children);

          /**
           * COMPONENTS
           */

          for (const component of blockNode.components) {

            addHeading(
              children,
              `COMPONENT - ${
                component._component ||
                component._type ||
                ""
              }`,
              HeadingLevel.HEADING_4
            );

            addJsonBlock(
              children,
              component
            );

            /**
             * Render every image associated
             * with this component.
             */
            await renderImages(
              component,
              assetMap,
              children
            );

            addSeparator(children);

          }
        }
      }
    }

    const doc =
      new Document({
        sections: [
          {
            children
          }
        ]
      });

    const buffer =
      await Packer.toBuffer(doc);

    fs.writeFile(
      outputPath,
      buffer,
      function(err) {

        if (err) {
          return done(err);
        }

        return done();

      }
    );

  } catch (err) {

    return done(err);

  }

};