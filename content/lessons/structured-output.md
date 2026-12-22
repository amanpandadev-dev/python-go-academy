Your code cannot use a friendly paragraph. It needs a name in one field, an amount in another and a date it can sort by. **Structured output** makes a model return data in a shape you define, so the rest of your program can rely on it.

## The problem it solves

Ask a model to "extract the invoice details as JSON" and it usually works. Then one day the reply starts with "Sure! Here is the JSON:", or a price arrives as "₹1,200/-", or a field has a new name. Your parser crashes at 2 a.m.

**An analogy.** It is the difference between asking someone to "write down your details" and handing them a printed form. The form has labelled boxes. A date goes in the date box, and there is a list to tick for the payment type. People can still write a wrong value, but the shape is always the same.

## Three levels of reliability

| Level | How it works | What can go wrong |
| --- | --- | --- |
| Ask in the prompt | "Reply in JSON" | Extra words, missing fields, invalid JSON |
| JSON mode | The provider guarantees valid JSON | Right syntax, but your fields may be missing |
| Schema-constrained | The provider only allows tokens that fit your schema | The shape is right; the **values** can still be wrong |

The third level is what you should use. While the model generates, any token that would break the schema is ruled out. After `"age":`, for instance, a letter is not possible. This is called **constrained decoding**.

## Describe the shape with Pydantic

Pydantic is the standard Python library for this. You write a class, and it gives you a JSON schema for the model and a validator for the reply.

```python
from datetime import date
from typing import Literal
from pydantic import BaseModel, Field, ValidationError

class Item(BaseModel):
    name: str
    quantity: int = Field(ge=1)                   # at least 1
    price: float = Field(ge=0, description="Price of one unit in rupees")

class Invoice(BaseModel):
    number: str
    issued: date
    payment: Literal["cash", "card", "upi", "unknown"]
    items: list[Item]

good = '{"number":"A-17","issued":"2026-12-01","payment":"upi","items":[{"name":"Pen","quantity":3,"price":10}]}'
inv = Invoice.model_validate_json(good)
print(inv.issued.year, inv.items[0].price * inv.items[0].quantity)

bad = '{"number":"A-18","issued":"yesterday","payment":"cheque","items":[{"name":"Pen","quantity":0,"price":10}]}'
try:
    Invoice.model_validate_json(bad)
except ValidationError as e:
    for err in e.errors():
        print(".".join(str(x) for x in err["loc"]), "->", err["msg"])
```

```text
2026 30.0
issued -> Input should be a valid date or datetime, input is too short
payment -> Input should be 'cash', 'card', 'upi' or 'unknown'
items.0.quantity -> Input should be greater than or equal to 1
```

- `Literal` limits a field to a fixed list. It is the best tool for classification.
- `date` turns the text into a real date object, so you can sort and compare.
- `Field(ge=1)` checks a range. `description` is sent to the model, so use it to remove doubt, as with "in rupees".
- `payment` includes `"unknown"`. This gives the model an honest way out.

The last point is the most important design rule on this page. **If a value may be missing, say so in the schema.** A required field with no way out forces the model to invent something.

## Get the object from a model

The SDKs accept the Pydantic class directly:

```python
# env: api
from typing import Literal, Optional
import anthropic
from pydantic import BaseModel

class Ticket(BaseModel):
    category: Literal["refund", "delay", "lost_item", "other"]
    urgent: bool
    booking_id: Optional[str]                     # None when the customer gave no id
    summary: str

client = anthropic.Anthropic()
r = client.messages.parse(
    model="claude-sonnet-5-6",
    max_tokens=1000,
    messages=[{"role": "user", "content":
        "Fill in the ticket from this message. Use null for a booking id that is not given.\n"
        "<message>Bus BK-204 left without me and I need to travel today!</message>"}],
    output_format=Ticket,
)
if r.stop_reason == "end_turn":
    ticket = r.parsed_output                      # a Ticket object, not text
    print(type(ticket).__name__, ticket.category)
else:
    print("no usable result:", r.stop_reason)     # max_tokens or refusal
```

With OpenAI the method is `client.responses.parse(..., text_format=Ticket)` and the result is `response.output_parsed`.

Check the stop reason even here. A reply cut off at the token limit is half an object, and a refusal has no object at all.

## Valid does not mean correct

A schema guarantees the shape. It cannot know whether the total on the invoice was really ₹540. Add your own checks for meaning:

```python
from pydantic import BaseModel, model_validator

class Line(BaseModel):
    name: str
    amount: float

class Bill(BaseModel):
    lines: list[Line]
    total: float

    @model_validator(mode="after")
    def total_matches(self):
        added = sum(l.amount for l in self.lines)
        if abs(added - self.total) > 0.01:
            raise ValueError(f"lines add up to {added}, but total says {self.total}")
        return self

for total in (150, 510):
    try:
        Bill(lines=[Line(name="Tea", amount=100), Line(name="Biscuits", amount=50)], total=total)
        print(total, "ok")
    except ValueError as e:
        print(total, "rejected:", e.errors()[0]["msg"])
```

```text
150 ok
510 rejected: Value error, lines add up to 150.0, but total says 510.0
```

This catches misread digits, which are the most common extraction error. For text fields, a cheap and strong check is to ask for the **exact quote** each value came from, then confirm in code that the quote is in the document:

```python
def grounded(document, extracted):
    """Return the fields whose quote cannot be found in the source."""
    flat = " ".join(document.split()).lower()
    return [field for field, item in extracted.items()
            if " ".join(item["quote"].split()).lower() not in flat]

doc = "Invoice A-17. Payment due\n within 30 days of delivery."
answer = {"number": {"value": "A-17", "quote": "Invoice A-17"},
          "terms": {"value": "30 days", "quote": "due within 30 days"},
          "late_fee": {"value": "2%", "quote": "a late fee of 2% applies"}}
print("not supported by the document:", grounded(doc, answer))
```

```text
not supported by the document: ['late_fee']
```

The model invented a late fee, and three lines of ordinary code found it. `split()` and `join` flatten the line break, which would otherwise hide a real match.

## Repair instead of giving up

When a check fails, send the error back once and let the model correct itself:

```python
from pydantic import BaseModel, Field, ValidationError

class Person(BaseModel):
    name: str
    age: int = Field(ge=0, le=120)

def extract(text, llm, tries=2):
    prompt = f"Extract the person as JSON from: {text}"
    for attempt in range(1, tries + 1):
        raw = llm(prompt)
        try:
            return Person.model_validate_json(raw), attempt
        except ValidationError as e:
            problem = "; ".join(f"{x['loc'][0]}: {x['msg']}" for x in e.errors())
            prompt += f"\n\nYour last answer was {raw}\nProblem: {problem}\nReturn corrected JSON."
    return None, tries                             # the caller decides what happens next

replies = iter(['{"name":"Asha","age":2003}', '{"name":"Asha","age":23}'])
person, attempts = extract("Asha, born 2003, is 23", lambda p: next(replies))
print(person, "after", attempts, "attempts")
```

```text
name='Asha' age=23 after 2 attempts
```

Limit the tries. If two attempts fail, the input is probably the problem, and a person should look at it.

## When the input is hard

Real documents are messy, and most of your work goes into the messy 10%. Three habits help.

**Give each field its own rule for conflicts.** An invoice may show two dates, one for the order and one for the bill. "Date" is a coin toss. "The date the invoice was issued, usually near the invoice number, not the delivery date" is a decision. You will discover these conflicts by reading failures, so expect to rewrite descriptions several times.

**Split long documents.** Extracting 40 fields from a 60-page contract in one call tends to miss some. Group the fields by topic, make one call per group, and merge the objects in code. Each call is easier to test and cheaper to repeat.

**Keep the original.** Store the source text, the model name and the prompt version beside the extracted row. When someone questions a value six months later, you can show where it came from, and when you improve the prompt you can run the old documents again.

## Designing a good schema

1. **Name fields the way a person would.** `delivery_date` beats `dt2`.
2. **Keep it flat.** Deep nesting makes mistakes more likely.
3. **Prefer a list of choices to free text** when you will filter or count by the field.
4. **Order matters.** Fields are written in order, so put `reasoning` or `evidence` before `verdict`. Then the verdict can depend on the evidence instead of being justified afterwards.
5. **Give units and formats** in the description.
6. **Do not ask for what code can compute.** Extract the lines and add them up yourself.

Providers support a subset of JSON Schema, and rules such as minimum values may not be enforced during generation. SDKs often move those rules into the description and check them after the reply. Your Pydantic validation is what guarantees them.

## A real use: from CVs to a table

A recruiter has 300 CVs. With a schema, each becomes a row: name, years of experience, a list of skills, and the latest role. The pipeline is then ordinary software. Read the file, extract, validate, repair once, save the good rows, and put the failures in a review queue. Measure it by labelling 30 CVs by hand and comparing **each field** separately. You may find that names are 100% right and years of experience only 80%, because people write overlapping jobs. That tells you where to improve the instructions, which a single overall score would hide.

Remember the empty cases as well: a CV that is a photo, one in another language, or a file that is not a CV at all. Add a field such as `is_cv` so that the model can say so.

One caution for this example: extraction organises information. Letting a model decide who gets an interview is a different matter, with serious fairness and legal questions, so keep that decision with a person.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| Every field is required, with no "unknown" | Use `Optional` or an `"unknown"` choice |
| Trusting values because the JSON is valid | Add checks on meaning and quotes |
| Cleaning JSON with regular expressions | Use the schema feature of the API |
| Putting the verdict before the evidence | Evidence first |
| Repairing for ever | One or two tries, then a person |

## Exercises

1. Write a `Recipe` model with a title, a difficulty of easy, medium or hard, a list of ingredients with amounts, and an optional time in minutes.
2. Add a validator to `Invoice` that rejects a date in the future.
3. A classifier must choose among 60 categories and often picks a near miss. Suggest a two-step design.

<details><summary>Solution to exercise 1</summary>

```python
from typing import Literal, Optional
from pydantic import BaseModel, Field

class Ingredient(BaseModel):
    name: str
    amount: str = Field(description="With its unit, for example '200 g'")

class Recipe(BaseModel):
    title: str
    difficulty: Literal["easy", "medium", "hard"]
    ingredients: list[Ingredient] = Field(min_length=1)
    minutes: Optional[int] = Field(default=None, ge=1)

r = Recipe(title="Dal", difficulty="easy", ingredients=[Ingredient(name="Toor dal", amount="200 g")])
print(r.model_dump())
```

</details>

<details><summary>Solution to exercise 2</summary>

```python
from datetime import date, timedelta
from pydantic import BaseModel, field_validator

class Dated(BaseModel):
    issued: date

    @field_validator("issued")
    @classmethod
    def not_future(cls, v):
        if v > date.today():
            raise ValueError("the invoice date is in the future")
        return v

print(Dated(issued=date.today()).issued <= date.today())
try:
    Dated(issued=date.today() + timedelta(days=1))
except ValueError as e:
    print(e.errors()[0]["msg"])
```

</details>

<details><summary>Solution to exercise 3</summary>

First choose one of about 8 broad groups. Then make a second call whose choices are only the categories in that group, with a one-line description of each. Fewer choices at a time means fewer near misses. Alternatively, use embeddings to shortlist the 5 most similar categories and let the model pick among them.
</details>

```questions
[B] What is structured output?
Making a model return data that follows a schema you define, such as an object with typed fields, so that a program can use it without parsing free text.
[B] What is the difference between JSON mode and schema-constrained output?
JSON mode guarantees valid JSON syntax only. Schema-constrained output also guarantees the field names, the types and the allowed values, because tokens that break the schema are ruled out during generation.
[B] What does Pydantic add?
You describe the data as a Python class. It produces the JSON schema for the model, validates and converts the reply, and gives clear errors that you can log or send back for a repair.
[I] The JSON is valid but the values are wrong. What do you do?
Add checks on meaning: totals that must add up, ranges, dates, known ids, and quotes that must appear in the source. Repair once with the error message, then send remaining failures to a person.
[I] Why should a schema allow "unknown" or null?
A required field forces the model to write something, so it invents a value when the source has none. An allowed empty value makes missing data visible.
[I] Why place a reasoning field before the verdict field?
Fields are generated in order. If the verdict comes first, the reasoning only justifies it. With evidence first, the verdict can use it.
[A] How does constrained decoding work?
The schema is compiled into a grammar or state machine. At every step, the decoder works out which tokens could still lead to a valid result and masks the logits of all others before sampling. The first use of a schema can be slower because it must be compiled, and the result is often cached.
[A] How would you measure an extraction pipeline?
Label a sample by hand and score each field separately with precision and recall, treating "wrong value" and "missing value" as different errors. Also track the validation failure rate, the repair rate and the share sent to people. Weight fields by the cost of an error, since a wrong amount matters more than a wrong title.
```

```quiz
[
  {"q": "What does a schema guarantee?", "options": ["The values are true", "The shape is right", "The cost is low"], "answer": 1, "why": "Shape only. Check meaning in your own code."},
  {"q": "A CV has no phone number and the phone field is required. What is likely?", "options": ["The model invents one or writes a filler", "The API always fails", "The field is skipped"], "answer": 0, "why": "Give missing values a legal way out, such as null."},
  {"q": "Which type suits a category field?", "options": ["str", "Literal with a list of choices", "float"], "answer": 1, "why": "It makes any other value impossible."}
]
```
