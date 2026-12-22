Many companies keep their data and their machine learning on one platform: **Databricks**. Job adverts ask for it all the time. The good news: most of what you see there, you already know. It is Spark for large tables, SQL, notebooks, and the MLflow from the lesson before. This lesson explains how the parts fit together and lets you practise the central ones on your own computer.

## The problem it solves

pandas works in the memory of one computer. A table with two billion rows does not fit. And in many companies the sales data lives in one system, the web data in another, and the models on somebody's laptop. Nobody knows who may see what.

**An analogy.** You have to count the red cars in ten thousand photos. Alone, it takes a week. With fifty friends, everybody gets two hundred photos, counts, and calls out one number. You add up fifty numbers. That is **Spark**: it cuts data into pieces, sends the *work* to the pieces, and collects small results. Databricks is the building with the tables, the friends, the doorman and the coffee.

## The parts and their names

| Name | What it is | You know it as |
| --- | --- | --- |
| **Apache Spark** | Calculates on many computers | pandas for huge tables |
| **Delta Lake** | Table format with versions and safe writing | A database table in files |
| **Unity Catalog** | One list of all tables, files and models, with rights | A library with a doorman |
| **Lakeflow Jobs** | Runs steps in order and on time | Airflow |
| **MLflow** | Experiments and the model registry | The lesson before |
| **Model Serving** | Puts a model behind an address | FastAPI plus Kubernetes |
| **Declarative Automation Bundles** | Project settings as files in Git | Terraform for Databricks |

Names change here more often than ideas. The bundles were called *Databricks Asset Bundles* until recently, and Lakeflow Jobs were simply *Workflows*. In an interview, explain the idea, and nobody will mind the old name.

## Spark on your own computer

`pip install pyspark` and Java are enough to practise. In a Databricks notebook, the variable `spark` already exists and the rest is the same:

```python
# env: local
# file: rides.py
import logging
from pyspark.sql import SparkSession, functions as F

spark = SparkSession.builder.master("local[2]").appName("learn").config("spark.ui.enabled", "false").config("spark.sql.shuffle.partitions", 4).getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

rides = spark.createDataFrame(
    [("Puri", "Mon", 120.0, 3), ("Puri", "Tue", 120.0, 0), ("Cuttack", "Mon", 60.0, 12), ("Cuttack", "Tue", 60.0, 45), ("Puri", "Mon", 120.0, 7)],
    ["city", "day", "price", "delay"],
)

report = (
    rides
    .withColumn("late", (F.col("delay") > 5).cast("int"))
    .groupBy("city")
    .agg(F.count("*").alias("rides"), F.sum("price").alias("income"), F.round(F.avg("late"), 2).alias("late_share"))
    .orderBy("city")
)
report.show()
```

```text
+-------+-----+------+----------+
|   city|rides|income|late_share|
+-------+-----+------+----------+
|Cuttack|    2| 120.0|       1.0|
|   Puri|    3| 360.0|      0.33|
+-------+-----+------+----------+
```

It reads like pandas with other words. The big difference is *when* something happens.

## Lazy: the plan comes first

`withColumn` and `groupBy` do nothing at first. Spark only writes down a plan. The work starts when you ask for a result with an **action** such as `show`, `count` or `write`. So Spark can improve the whole plan before it begins. It reads only the needed columns, for example, and filters as early as possible.

```python
# env: local
from pyspark.sql import SparkSession, functions as F

spark = SparkSession.builder.master("local[2]").config("spark.ui.enabled", "false").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

spark.range(1_000_000).withColumn("group", F.col("id") % 100).withColumn("text", F.lit("x")).write.mode("overwrite").parquet("numbers")
table = spark.read.parquet("numbers")
plan = table.select("group", "text", "id").filter("group = 7").select("id")

text = plan._jdf.queryExecution().executedPlan().toString()
print("reads column 'text':", "text" in text.split("ReadSchema:")[1])
print("filter given to the file reader:", "EqualTo(group,7)" in text)
print("rows:", plan.count())
```

```text
reads column 'text': False
filter given to the file reader: True
rows: 10000
```

We asked for the column `text`, but later threw it away. Spark noticed and never read it. It also gave the filter to the file reader, which can skip whole blocks. You can see the plan yourself with `plan.explain()`.

## Shuffle: the expensive step

`filter` works on each piece alone. `groupBy` and `join` need rows with the same key on the same computer. So data has to travel through the network. This is the **shuffle**, and most slow Spark jobs are slow because of it. Three habits help:

- **Filter and select early**, so that less data travels.
- **Broadcast a small table.** If you join 2 billion rides with 500 cities, send the small table to every computer. Then the large one stays where it is: `rides.join(F.broadcast(cities), "city")`.
- **Watch for skew.** If 80 % of the rides belong to one city, one computer gets 80 % of the work, and the others wait.

## Medallion: three stages of cleanliness

Teams on Databricks usually build their tables in three layers:

| Layer | Content | Rule |
| --- | --- | --- |
| **Bronze** | Raw data as it came | Never change it. You can always start again from here |
| **Silver** | Checked, copies removed, types right | One row per real thing |
| **Gold** | Ready for reports and models | Answers a question of the business |

```python
# env: local
from pyspark.sql import SparkSession, functions as F
from pyspark.sql.window import Window

spark = SparkSession.builder.master("local[2]").config("spark.ui.enabled", "false").config("spark.sql.shuffle.partitions", 2).getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

bronze = spark.createDataFrame(
    [("t1", "120", "2026-12-01 10:00"), ("t1", "130", "2026-12-01 10:05"), ("t2", "abc", "2026-12-01 11:00"), ("t3", "60", "2026-12-02 09:00")],
    ["ticket", "price", "changed"],
)
newest = Window.partitionBy("ticket").orderBy(F.col("changed").desc())
typed = bronze.withColumn("price", F.expr("try_cast(price AS DOUBLE)"))
silver = typed.filter("price IS NOT NULL").withColumn("n", F.row_number().over(newest)).filter("n = 1").drop("n")
rejected = typed.filter("price IS NULL").count()
gold = silver.groupBy(F.to_date("changed").alias("day")).agg(F.sum("price").alias("income")).orderBy("day")

print("rejected rows:", rejected)
gold.show()
```

```text
rejected rows: 1
+----------+------+
|       day|income|
+----------+------+
|2026-12-01| 130.0|
|2026-12-02|  60.0|
+----------+------+
```

Ticket `t1` came twice, and the newest version won. The row with the price "abc" was counted and not silently dropped. If the number of rejected rows jumps one morning, you know that a source has changed.

## Delta tables

Delta adds to simple files what a database has: safe writing by several jobs, updates, and a history. On Databricks, each table is a Delta table by default:

```sql
MERGE INTO sales.silver.tickets AS t
USING sales.bronze.tickets_today AS n ON t.ticket = n.ticket
WHEN MATCHED THEN UPDATE SET *
WHEN NOT MATCHED THEN INSERT *;

DESCRIBE HISTORY sales.silver.tickets;
SELECT * FROM sales.silver.tickets VERSION AS OF 41;   -- the table as it was before
```

The history is a gift for machine learning. If you write down the table version in your MLflow run, you can train on exactly the same data a month later.

## A model in Unity Catalog

The code is the MLflow code that you know. Only the name gets three parts, `catalog.schema.name`, like a table:

```python
# env: docs
import mlflow
from sklearn.ensemble import GradientBoostingClassifier

mlflow.set_registry_uri("databricks-uc")                    # the default with MLflow 3 on Databricks
data = spark.table("sales.gold.customers").toPandas()       # a gold table small enough for one computer
X, y = data.drop(columns=["left"]), data["left"]

with mlflow.start_run():
    model = GradientBoostingClassifier().fit(X, y)
    mlflow.sklearn.log_model(model, name="model", input_example=X.head(2),
                             registered_model_name="sales.models.churn")

mlflow.MlflowClient().set_registered_model_alias("sales.models.churn", "champion", 1)

# Predict for a huge table, spread over all computers of the cluster
predict = mlflow.pyfunc.spark_udf(spark, "models:/sales.models.churn@champion")
customers = spark.table("sales.gold.customers")
customers.withColumn("risk", predict(*X.columns)).write.mode("overwrite").saveAsTable("sales.gold.risks")
```

Because tables and models live in the same catalog, the platform can show the **lineage**: this model was trained from that table, which comes from those sources. If a source had wrong data last Tuesday, you see which models are affected.

## The project as a file

Clicking a job together in the browser works for the first try. For real projects, describe it in a bundle, keep it in Git, and release it to a test and a production workspace:

```yaml
bundle:
  name: churn

resources:
  jobs:
    train_churn:
      name: train-churn
      schedule:
        quartz_cron_expression: "0 0 3 ? * MON"
        timezone_id: Asia/Kolkata
      tasks:
        - task_key: features
          notebook_task: {notebook_path: ./src/features.py}
        - task_key: train
          depends_on: [{task_key: features}]
          notebook_task: {notebook_path: ./src/train.py}

targets:
  dev:
    mode: development
    default: true
  prod:
    mode: production
    workspace:
      host: https://your-workspace.cloud.databricks.com
```

```bash
databricks bundle validate
databricks bundle deploy -t dev
databricks bundle run train_churn -t dev
```

In CI/CD, the same commands run with `-t prod` after the tests have passed.

## What costs money

You pay for the time that computers are running. Three rules save most of the bill:

- Let clusters **stop by themselves** after 10 to 20 minutes without work. A forgotten cluster over a weekend is the classic expensive mistake.
- Use **job compute** or **serverless** for scheduled work, and not the interactive cluster of a colleague.
- Do not use Spark for small data. Two million rows are finished in pandas, Polars or DuckDB before a cluster has started.

There is a free edition for learning. Look at its current limits before you plan a course around it.

## In the interview: how it sounds

**Interviewer:** "A Spark job that took 10 minutes now takes 2 hours. What do you check?"

**You:** "First, whether the data grew or the code changed. Then I open the Spark UI and look for the slow stage. If one task runs much longer than the others, it is skew: one key has too many rows. If all are slow and much data is written in the shuffle, I look for a join that lost its broadcast, for example because the small table grew over the limit. If there are thousands of tiny files, reading is the problem, and I would compact the table."

## Common mistakes

| Mistake | Fix |
| --- | --- |
| `toPandas()` on a huge table | Aggregate first, then convert |
| Python function (UDF) for simple work | Built-in functions from `F` are many times faster |
| Calling `count()` everywhere for checking | Each action runs the whole plan again |
| All data in one catalog with all rights | Separate dev and prod, rights by group |
| Production job as a notebook in a private folder | A bundle in Git |

## Exercises

1. Which of these start work: `select`, `filter`, `count`, `join`, `write`?
2. Use Spark SQL instead of functions for the first report.
3. Why should the bronze layer keep obviously wrong rows?

<details><summary>Solution to exercise 1</summary>

`count` and `write` are actions and start the work. The others only extend the plan. That is why an error in a `filter` may appear many lines later, at the first `count`.
</details>

<details><summary>Solution to exercise 2</summary>

```python
# env: local
from pyspark.sql import SparkSession

spark = SparkSession.builder.master("local[2]").config("spark.ui.enabled", "false").config("spark.sql.shuffle.partitions", 2).getOrCreate()
spark.sparkContext.setLogLevel("ERROR")
spark.createDataFrame([("Puri", 120.0, 3), ("Cuttack", 60.0, 45), ("Puri", 120.0, 7)], ["city", "price", "delay"]).createOrReplaceTempView("rides")
spark.sql("SELECT city, COUNT(*) AS rides, SUM(price) AS income FROM rides GROUP BY city ORDER BY city").show()
```

Both ways create the same plan and are equally fast. Use what your team reads more easily.
</details>

<details><summary>Solution to exercise 3</summary>

They are the evidence. Perhaps your cleaning rule is wrong and the row is fine. Perhaps the source is broken and you have to prove it. If bronze is complete, you can correct the rule and build silver again. If you threw the rows away, they are gone.
</details>

```questions
[B] What is Apache Spark?
An engine that splits large data into parts, processes them on many computers at the same time and combines the results.
[B] What do bronze, silver and gold mean?
Raw data as received, cleaned and checked data, and data prepared for reports or models.
[B] What does Unity Catalog do?
It is the central list of tables, files and models with access rights, and it shows where data comes from.
[I] What is lazy evaluation in Spark?
Transformations only extend a plan. An action such as count or write starts the work, so Spark can optimise the whole plan first.
[I] What is a shuffle and why is it expensive?
Rows with the same key are sent through the network to the same machine for joins and groupings. It costs network, disk and waiting time.
[I] What does Delta Lake add to Parquet files?
Transactions, updates and merges, checks of the schema, and a history that lets you read older versions.
[A] How do you find and fix data skew?
In the Spark UI, one task of a stage takes far longer than the others. Broadcast the small side, let adaptive execution split large partitions, handle the hot key separately, or add a random part to the key.
[A] How do you make training reproducible on Databricks?
Record the Delta table version, the code commit, the runtime version and parameters in the MLflow run, register the model in Unity Catalog, and run the training as a job from a bundle instead of an interactive notebook.
```

```quiz
[
  {"q": "Which call starts the calculation?", "options": ["filter", "groupBy", "count"], "answer": 2, "why": "count is an action."},
  {"q": "You join 2 billion rows with 500 rows. What helps?", "options": ["Broadcast the small table", "Sort both", "toPandas"], "answer": 0, "why": "Then the large table does not have to move."},
  {"q": "Your table has 200,000 rows. What do you use?", "options": ["A Spark cluster", "pandas or DuckDB"], "answer": 1, "why": "Starting a cluster takes longer than the whole job."}
]
```
